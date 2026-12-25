
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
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

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (!propertyId || propertyId.length > 128) {
      return NextResponse.json(
        { error: "Property ID is required." },
        { status: 400 }
      );
    }

    if (message.length > 1000) {
      return NextResponse.json(
        { error: "Message cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    // Fetch tenant's current name from database for notification.
    const tenant = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { id: true, name: true },
    });

    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant account not found." },
        { status: 403 }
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
        { error: "Property not found or unavailable." },
        { status: 404 }
      );
    }

    if (property.owner.isBlocked) {
      return NextResponse.json(
        { error: "This property is currently unavailable." },
        { status: 409 }
      );
    }

    if (property.availability !== "AVAILABLE") {
      return NextResponse.json(
        {
          error: `This property is currently ${property.availability.toLowerCase()}. Rental requests are not allowed.`,
        },
        { status: 409 }
      );
    }

    const existingRequest = await prisma.rentalRequest.findFirst({
      where: {
        tenantId: tenant.id,
        propertyId,
        status: "PENDING",
      },
      select: { id: true },
    });

    if (existingRequest) {
      return NextResponse.json(
        { error: "You already have a pending request for this property." },
        { status: 409 }
      );
    }

    const rentalRequest = await prisma.$transaction(async (tx) => {
      const newRequest = await tx.rentalRequest.create({
        data: {
          tenantId: tenant.id,
          propertyId,
          message: message || null,
        },
        select: {
          id: true,
          propertyId: true,
          message: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.notification.create({
        data: {
          userId: property.owner.id,
          title: "New Rental Request",
          message: `${tenant.name} has sent a rental request for ${property.title}.`,
          link: "/owner/requests",
        },
      });

      return newRequest;
    });

    return NextResponse.json(
      {
        message: "Rental request sent successfully!",
        rentalRequest,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create rental request error:", error);

    return NextResponse.json(
      { error: "Unable to send rental request. Please try again." },
      { status: 500 }
    );
  }
}
