
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

// POST: Submit a report against a property or review (TENANT only)
export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const body = await req.json();

    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const propertyId =
      typeof body.propertyId === "string" ? body.propertyId.trim() : "";

    const reviewId =
      typeof body.reviewId === "string" ? body.reviewId.trim() : "";

    if (!reason || reason.length > 100) {
      return NextResponse.json(
        { error: "Reason is required and must be under 100 characters." },
        { status: 400 }
      );
    }

    if (description.length > 1000) {
      return NextResponse.json(
        { error: "Description cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    if ((!propertyId && !reviewId) || (propertyId && reviewId)) {
      return NextResponse.json(
        { error: "Report either a property or a review, not both." },
        { status: 400 }
      );
    }

    if (propertyId) {
      const property = await prisma.property.findUnique({
        where: { id: propertyId },
        select: { id: true },
      });

      if (!property) {
        return NextResponse.json(
          { error: "Property not found." },
          { status: 404 }
        );
      }
    }

    if (reviewId) {
      const review = await prisma.review.findUnique({
        where: { id: reviewId },
        select: { id: true },
      });

      if (!review) {
        return NextResponse.json(
          { error: "Review not found." },
          { status: 404 }
        );
      }
    }

    const existingReport = await prisma.report.findFirst({
      where: {
        reporterId: auth.user.id,
        status: "PENDING",
        ...(propertyId ? { propertyId } : { reviewId }),
      },
      select: { id: true },
    });

    if (existingReport) {
      return NextResponse.json(
        { error: "You already have a pending report for this item." },
        { status: 409 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId: auth.user.id,
        reason,
        description: description || null,
        ...(propertyId ? { propertyId } : { reviewId }),
      },
    });

    return NextResponse.json(
      {
        message: "Report submitted successfully!",
        report,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Submit report error:", error);

    return NextResponse.json(
      { error: "Unable to submit report." },
      { status: 500 }
    );
  }
}
