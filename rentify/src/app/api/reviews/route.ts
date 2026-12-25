
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

// GET: Fetch reviews for a property (public)
export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const propertyId = req.nextUrl.searchParams.get("propertyId");

    if (!propertyId) {
      return NextResponse.json(
        { error: "Property ID is required." },
        { status: 400 }
      );
    }

    const reviews = await prisma.review.findMany({
      where: { propertyId },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const averageRating =
      reviews.length > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        : 0;

    return NextResponse.json(
      {
        reviews,
        averageRating: Number(averageRating.toFixed(1)),
        totalReviews: reviews.length,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Get reviews error:", error);

    return NextResponse.json(
      { error: "Unable to fetch reviews." },
      { status: 500 }
    );
  }
}

// POST: Submit a review (TENANT only)
export async function POST(req: NextRequest) {
  // Cookie-authenticated mutations must reject cross-origin browser requests.
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== req.nextUrl.origin) {
        return NextResponse.json(
          { error: "Cross-origin request rejected." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }
  }

  await connection();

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

    const rating = body.rating;

    const comment =
      typeof body.comment === "string" ? body.comment.trim() : "";

    if (!propertyId) {
      return NextResponse.json(
        { error: "Valid property ID is required." },
        { status: 400 }
      );
    }

    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Rating must be between 1 and 5." },
        { status: 400 }
      );
    }

    if (!comment || comment.length > 1000) {
      return NextResponse.json(
        { error: "Review must be between 1 and 1000 characters." },
        { status: 400 }
      );
    }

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

    const existingReview = await prisma.review.findUnique({
      where: {
        userId_propertyId: {
          userId: auth.user.id,
          propertyId,
        },
      },
      select: { id: true },
    });

    if (existingReview) {
      return NextResponse.json(
        { error: "You have already reviewed this property." },
        { status: 409 }
      );
    }

    const review = await prisma.review.create({
      data: {
        userId: auth.user.id,
        propertyId,
        rating,
        comment,
      },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Review submitted successfully!",
        review,
      },
      {
        status: 201,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      }
    );
  } catch (error) {
    // The unique (userId, propertyId) constraint also protects concurrent submissions.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "You have already reviewed this property." },
        { status: 409 }
      );
    }

    console.error("Submit review error:", error);

    return NextResponse.json(
      { error: "Unable to submit review." },
      { status: 500 }
    );
  }
}
