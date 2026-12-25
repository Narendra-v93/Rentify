
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateRequest(req, ["OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const { id } = await context.params;

    if (!id || typeof id !== "string" || id.length > 128) {
      return NextResponse.json(
        { error: "Valid rental request ID is required." },
        { status: 400 }
      );
    }

    const body = await readJsonObject(req);
    if (!body) {
      return NextResponse.json(
        { error: "A valid JSON object is required." },
        { status: 400 }
      );
    }
    const status = body.status;

    if (status !== "ACCEPTED" && status !== "REJECTED") {
      return NextResponse.json(
        { error: "Status must be ACCEPTED or REJECTED." },
        { status: 400 }
      );
    }

    const rentalRequest = await prisma.rentalRequest.findFirst({
      where: {
        id,
        property: {
          ownerId: auth.user.id,
        },
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!rentalRequest) {
      return NextResponse.json(
        { error: "Rental request not found." },
        { status: 404 }
      );
    }

    if (rentalRequest.status !== "PENDING") {
      return NextResponse.json(
        { error: "This request has already been processed." },
        { status: 409 }
      );
    }

    // Conditional update prevents two simultaneous status changes.
    const updateResult = await prisma.rentalRequest.updateMany({
      where: {
        id,
        status: "PENDING",
        property: {
          ownerId: auth.user.id,
        },
      },
      data: { status },
    });

    if (updateResult.count === 0) {
      return NextResponse.json(
        { error: "This request has already been processed." },
        { status: 409 }
      );
    }

    const updatedRequest = await prisma.rentalRequest.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      message: `Rental request ${status.toLowerCase()} successfully!`,
      rentalRequest: updatedRequest,
    });
  } catch (error) {
    console.error("Update rental request error:", error);

    return NextResponse.json(
      { error: "Unable to update rental request." },
      { status: 500 }
    );
  }
}
