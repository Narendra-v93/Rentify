
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

function blockedResponse(blockReason: string | null) {
  return NextResponse.json(
    {
      error: "Your account has been blocked. You cannot access this feature.",
      code: "ACCOUNT_BLOCKED",
      blockReason,
    },
    { status: 403 }
  );
}

// TENANT: Create visit request
export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message },
        { status: auth.status }
      );
    }

    const tenant = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        name: true,
        role: true,
        isBlocked: true,
        blockReason: true,
      },
    });

    if (!tenant || tenant.role !== "TENANT") {
      return NextResponse.json(
        { error: "Tenant account not found." },
        { status: 403 }
      );
    }

    if (tenant.isBlocked) {
      return blockedResponse(tenant.blockReason);
    }

    const body = await readJsonObject(req);
    if (!body) {
      return NextResponse.json(
        { error: "A valid JSON object is required." },
        { status: 400 }
      );
    }

    const propertyId =
      typeof body.propertyId === "string" ? body.propertyId.trim() : "";

    const visitDateString =
      typeof body.visitDate === "string" ? body.visitDate.trim() : "";

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (
      !propertyId ||
      propertyId.length > 128 ||
      !visitDateString ||
      visitDateString.length > 64
    ) {
      return NextResponse.json(
        { error: "Property and visit date are required." },
        { status: 400 }
      );
    }

    const visitDate = new Date(visitDateString);

    if (Number.isNaN(visitDate.getTime()) || visitDate <= new Date()) {
      return NextResponse.json(
        { error: "Please select a valid future date and time." },
        { status: 400 }
      );
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: "Message cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      include: {
        owner: {
          select: {
            id: true,
            role: true,
            isBlocked: true,
          },
        },
      },
    });

    if (!property || property.owner.role !== "OWNER") {
      return NextResponse.json(
        { error: "Property not found." },
        { status: 404 }
      );
    }

    if (property.owner.isBlocked) {
      return NextResponse.json(
        { error: "This property is currently unavailable for visits." },
        { status: 409 }
      );
    }

    if (property.availability !== "AVAILABLE") {
      return NextResponse.json(
        { error: "This property is not currently available for visits." },
        { status: 409 }
      );
    }

    const existingVisit = await prisma.propertyVisit.findFirst({
      where: {
        tenantId: tenant.id,
        propertyId,
        status: "PENDING",
      },
    });

    if (existingVisit) {
      return NextResponse.json(
        { error: "You already have a pending visit request." },
        { status: 409 }
      );
    }

    const propertyVisit = await prisma.$transaction(async (tx) => {
      const visit = await tx.propertyVisit.create({
        data: {
          tenantId: tenant.id,
          propertyId,
          visitDate,
          message: message || null,
        },
      });

      await tx.notification.create({
        data: {
          userId: property.owner.id,
          title: "New Property Visit Request",
          message: `${tenant.name} has requested a visit for ${property.title}.`,
          link: "/owner/visits",
        },
      });

      return visit;
    });

    return NextResponse.json(
      {
        message: "Property visit request sent successfully!",
        propertyVisit,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create property visit error:", error);

    return NextResponse.json(
      { error: "Unable to create visit request." },
      { status: 500 }
    );
  }
}

// OWNER / TENANT: Get visit requests
export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["OWNER", "TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message },
        { status: auth.status }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        role: true,
        isBlocked: true,
        blockReason: true,
      },
    });

    if (!user || user.role !== auth.user.role) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 403 }
      );
    }

    if (user.isBlocked) {
      return blockedResponse(user.blockReason);
    }

    const visits = await prisma.propertyVisit.findMany({
      where:
        user.role === "OWNER"
          ? {
              property: {
                ownerId: user.id,
              },
            }
          : {
              tenantId: user.id,
            },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            image: true,
          },
        },
        property: {
          select: {
            id: true,
            title: true,
            address: true,
            city: true,
            images: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({ visits }, { status: 200 });
  } catch (error) {
    console.error("Get property visits error:", error);

    return NextResponse.json(
      { error: "Unable to load visit requests." },
      { status: 500 }
    );
  }
}

// OWNER: Accept or reject a visit request
export async function PATCH(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message },
        { status: auth.status }
      );
    }

    const owner = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        role: true,
        isBlocked: true,
        blockReason: true,
      },
    });

    if (!owner || owner.role !== "OWNER") {
      return NextResponse.json(
        { error: "Owner account not found." },
        { status: 403 }
      );
    }

    if (owner.isBlocked) {
      return blockedResponse(owner.blockReason);
    }

    const body = await readJsonObject(req);
    if (!body) {
      return NextResponse.json(
        { error: "A valid JSON object is required." },
        { status: 400 }
      );
    }

    const visitId =
      typeof body.visitId === "string" ? body.visitId.trim() : "";

    const status = body.status;

    if (
      !visitId ||
      visitId.length > 128 ||
      (status !== "ACCEPTED" && status !== "REJECTED")
    ) {
      return NextResponse.json(
        { error: "Valid visit ID and status are required." },
        { status: 400 }
      );
    }

    const visit = await prisma.propertyVisit.findFirst({
      where: {
        id: visitId,
        property: {
          ownerId: owner.id,
        },
      },
      include: {
        property: {
          select: { title: true },
        },
        tenant: {
          select: { id: true },
        },
      },
    });

    if (!visit) {
      return NextResponse.json(
        { error: "Visit request not found." },
        { status: 404 }
      );
    }

    if (visit.status !== "PENDING") {
      return NextResponse.json(
        { error: "This visit request has already been processed." },
        { status: 409 }
      );
    }

    const updatedVisit = await prisma.$transaction(async (tx) => {
      // Conditional update makes accept/reject single-winner under concurrent requests.
      const result = await tx.propertyVisit.updateMany({
        where: {
          id: visitId,
          status: "PENDING",
          property: { ownerId: owner.id },
        },
        data: { status },
      });

      if (result.count === 0) return null;

      const updated = await tx.propertyVisit.findUnique({
        where: { id: visitId },
      });

      await tx.notification.create({
        data: {
          userId: visit.tenant.id,
          title:
            status === "ACCEPTED"
              ? "Property Visit Accepted"
              : "Property Visit Rejected",
          message: `Your visit request for ${visit.property.title} has been ${status.toLowerCase()}.`,
          link: "/tenant/visits",
        },
      });

      return updated;
    });

    if (!updatedVisit) {
      return NextResponse.json(
        { error: "This visit request has already been processed." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message: `Visit request ${status.toLowerCase()} successfully.`,
        visit: updatedVisit,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update property visit error:", error);

    return NextResponse.json(
      { error: "Unable to update visit request." },
      { status: 500 }
    );
  }
}
