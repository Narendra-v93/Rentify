
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: Fetch properties list OR linked record details
export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(req.url);

    // Fetch linked records for one property
    const detailsId = searchParams.get("detailsId");
    const search = searchParams.get("search")?.trim() || "";
    const city = searchParams.get("city")?.trim() || "";
    const propertyType = searchParams.get("propertyType") || "";
    const availability = searchParams.get("availability") || "";

    if (
      (detailsId !== null && (!detailsId.trim() || detailsId.length > 191)) ||
      search.length > 100 ||
      city.length > 100 ||
      propertyType.length > 40 ||
      (availability && !["AVAILABLE", "BOOKED", "RENTED"].includes(availability))
    ) {
      return NextResponse.json(
        { error: "Invalid property filter or ID." },
        { status: 400 }
      );
    }

    if (detailsId) {
      const property = await prisma.property.findUnique({
        where: { id: detailsId },
        select: {
          id: true,
          title: true,
          favorites: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              createdAt: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
          reviews: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              rating: true,
              comment: true,
              createdAt: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          rentalRequests: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              message: true,
              status: true,
              createdAt: true,
              tenant: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
          visits: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              visitDate: true,
              message: true,
              status: true,
              createdAt: true,
              tenant: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  phone: true,
                },
              },
            },
          },
        },
      });

      if (!property) {
        return NextResponse.json(
          { error: "Property not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({
        property: {
          id: property.id,
          title: property.title,
        },
        linkedRecords: {
          favorites: property.favorites,
          reviews: property.reviews,
          rentalRequests: property.rentalRequests,
          visits: property.visits,
        },
        counts: {
          favorites: property.favorites.length,
          reviews: property.reviews.length,
          rentalRequests: property.rentalRequests.length,
          visits: property.visits.length,
        },
      });
    }

    // Normal property listing
    const where: any = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { address: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { owner: { name: { contains: search, mode: "insensitive" } } },
        { owner: { email: { contains: search, mode: "insensitive" } } },
      ];
    }

    if (city) {
      where.city = { contains: city, mode: "insensitive" };
    }

    if (propertyType) where.propertyType = propertyType;
    if (availability) where.availability = availability;

    const [properties, total, cities] = await Promise.all([
      prisma.property.findMany({
        where,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              image: true,
            },
          },
          _count: {
            select: {
              favorites: true,
              reviews: true,
              rentalRequests: true,
              visits: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      prisma.property.count({ where }),

      prisma.property.findMany({
        select: { city: true },
        distinct: ["city"],
        orderBy: { city: "asc" },
      }),
    ]);

    return NextResponse.json({
      properties,
      total,
      cities: cities.map((item) => item.city),
    });
  } catch (error) {
    console.error("Admin get properties error:", error);

    return NextResponse.json(
      { error: "Failed to fetch properties." },
      { status: 500 }
    );
  }
}

// DELETE: Delete only when no related records exist
export async function DELETE(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { error: "Invalid request body." },
          { status: 400 }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const id = typeof body.id === "string" ? body.id.trim() : "";

    if (!id || id.length > 191) {
      return NextResponse.json(
        { error: "Valid property ID is required." },
        { status: 400 }
      );
    }

    const property = await prisma.property.findUnique({
      where: { id },
      select: {
        id: true,
        _count: {
          select: {
            favorites: true,
            reviews: true,
            rentalRequests: true,
            visits: true,
          },
        },
      },
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found." },
        { status: 404 }
      );
    }

    const related = property._count;

    const totalRelated =
      related.favorites +
      related.reviews +
      related.rentalRequests +
      related.visits;

    if (totalRelated > 0) {
      return NextResponse.json(
        {
          error:
            "This property has linked records and cannot be deleted safely.",
          related,
        },
        { status: 409 }
      );
    }

    await prisma.property.delete({ where: { id } });

    return NextResponse.json({
      message: "Property deleted successfully.",
    });
  } catch (error) {
    console.error("Admin delete property error:", error);

    return NextResponse.json(
      { error: "Unable to delete property." },
      { status: 500 }
    );
  }
}
