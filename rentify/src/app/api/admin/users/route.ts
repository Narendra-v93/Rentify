
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: Fetch all users
export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        isBlocked: true,
        blockedAt: true,
        blockReason: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        message: "Users fetched successfully.",
        total: users.length,
        users,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin users GET error:", error);

    return NextResponse.json(
      { message: "Failed to fetch users." },
      { status: 500 }
    );
  }
}

// PATCH: Block or unblock a user
export async function PATCH(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { message: "Invalid request body." },
          { status: 400 }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const action = body.action;
    const reason = body.reason;

    if (!userId || userId.length > 191 || !["BLOCK", "UNBLOCK"].includes(String(action))) {
      return NextResponse.json(
        { message: "Valid userId and action are required." },
        { status: 400 }
      );
    }

    if (reason !== undefined && typeof reason !== "string") {
      return NextResponse.json(
        { message: "Block reason must be text." },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { message: "You cannot block or unblock your own account." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        isBlocked: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found." },
        { status: 404 }
      );
    }

    if (user.role === "ADMIN") {
      return NextResponse.json(
        { message: "Admin accounts cannot be blocked." },
        { status: 403 }
      );
    }

    if (action === "BLOCK") {
      if (user.isBlocked) {
        return NextResponse.json(
          { message: "User is already blocked." },
          { status: 400 }
        );
      }

      const cleanReason =
        typeof reason === "string" ? reason.trim() : "";

      if (cleanReason.length > 500) {
        return NextResponse.json(
          { message: "Block reason cannot exceed 500 characters." },
          { status: 400 }
        );
      }

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          isBlocked: true,
          blockedAt: new Date(),
          blockReason: cleanReason || null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isBlocked: true,
          blockedAt: true,
          blockReason: true,
        },
      });

      return NextResponse.json(
        {
          message: "User blocked successfully.",
          user: updatedUser,
        },
        { status: 200 }
      );
    }

    if (!user.isBlocked) {
      return NextResponse.json(
        { message: "User is not blocked." },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        isBlocked: false,
        blockedAt: null,
        blockReason: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        blockedAt: true,
        blockReason: true,
      },
    });

    return NextResponse.json(
      {
        message: "User unblocked successfully.",
        user: updatedUser,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin users PATCH error:", error);

    return NextResponse.json(
      { message: "Failed to update user status." },
      { status: 500 }
    );
  }
}

// DELETE: Permanently delete a user safely
export async function DELETE(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const userId = request.nextUrl.searchParams.get("userId");

    if (!userId || userId.length > 191) {
      return NextResponse.json(
        { message: "A valid user ID is required." },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { message: "You cannot delete your own admin account." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        name: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { message: "User not found." },
        { status: 404 }
      );
    }

    if (user.role === "ADMIN") {
      return NextResponse.json(
        { message: "Admin accounts cannot be deleted from this panel." },
        { status: 403 }
      );
    }

    const [
      properties,
      rentalRequests,
      propertyVisits,
      reviews,
      submittedReports,
    ] = await Promise.all([
      prisma.property.count({ where: { ownerId: userId } }),
      prisma.rentalRequest.count({ where: { tenantId: userId } }),
      prisma.propertyVisit.count({ where: { tenantId: userId } }),
      prisma.review.count({ where: { userId } }),
      prisma.report.count({ where: { reporterId: userId } }),
    ]);

    const linkedRecords = {
      properties,
      rentalRequests,
      propertyVisits,
      reviews,
      submittedReports,
    };

    const hasLinkedRecords = Object.values(linkedRecords).some(
      (count) => count > 0
    );

    if (hasLinkedRecords) {
      return NextResponse.json(
        {
          message:
            "This user has linked records. Delete is blocked to protect existing data. You can block this account instead.",
          linkedRecords,
        },
        { status: 409 }
      );
    }

    await prisma.user.delete({
      where: { id: userId },
    });

    return NextResponse.json(
      {
        message: `User ${user.name} has been permanently deleted.`,
        deletedUserId: userId,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin users DELETE error:", error);

    return NextResponse.json(
      { message: "Failed to delete user." },
      { status: 500 }
    );
  }
}
