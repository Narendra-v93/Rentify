
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    // Only authenticated tenants can browse properties.
    const auth = await authenticateRequest(request, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        {
          status: auth.status,
          headers: PRIVATE_NO_STORE,
        }
      );
    }

    const { searchParams } = new URL(request.url);

    const rawLimit = Number(searchParams.get("limit") ?? 60);
    const take = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100)
      : 60;

    const search = (searchParams.get("q") ?? "").trim().slice(0, 100);
    const city = (searchParams.get("city") ?? "").trim().slice(0, 80);
    const propertyType = (searchParams.get("type") ?? "")
      .trim()
      .toUpperCase();

    const minRentRaw = searchParams.get("minRent");
    const maxRentRaw = searchParams.get("maxRent");

    const minRent =
      minRentRaw === null ? undefined : Number(minRentRaw);

    const maxRent =
      maxRentRaw === null ? undefined : Number(maxRentRaw);

    if (
      (minRent !== undefined &&
        (!Number.isFinite(minRent) || minRent < 0)) ||
      (maxRent !== undefined &&
        (!Number.isFinite(maxRent) || maxRent < 0)) ||
      (minRent !== undefined &&
        maxRent !== undefined &&
        minRent > maxRent)
    ) {
      return NextResponse.json(
        { error: "Please provide a valid rent range." },
        { status: 400, headers: PRIVATE_NO_STORE }
      );
    }

    const allowedTypes = ["FLAT", "HOUSE", "VILLA", "PG", "ROOM"];

    if (propertyType && !allowedTypes.includes(propertyType)) {
      return NextResponse.json(
        { error: "Invalid property type." },
        { status: 400, headers: PRIVATE_NO_STORE }
      );
    }

    const sort = searchParams.get("sort") ?? "latest";
    const orderBy =
      sort === "price_asc"
        ? { price: "asc" as const }
        : sort === "price_desc"
          ? { price: "desc" as const }
          : { createdAt: "desc" as const };

    if (!["latest", "price_asc", "price_desc"].includes(sort)) {
      return NextResponse.json(
        { error: "Invalid sort option." },
        { status: 400, headers: PRIVATE_NO_STORE }
      );
    }

    const properties = await prisma.property.findMany({
      where: {
        availability: "AVAILABLE",
        owner: {
          role: "OWNER",
          isBlocked: false,
        },

        ...(city
          ? {
              city: {
                equals: city,
                mode: "insensitive" as const,
              },
            }
          : {}),

        ...(propertyType ? { propertyType } : {}),

        ...(minRent !== undefined || maxRent !== undefined
          ? {
              price: {
                ...(minRent !== undefined ? { gte: minRent } : {}),
                ...(maxRent !== undefined ? { lte: maxRent } : {}),
              },
            }
          : {}),

        ...(search
          ? {
              OR: [
                {
                  title: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
                {
                  description: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
                {
                  city: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
                {
                  address: {
                    contains: search,
                    mode: "insensitive" as const,
                  },
                },
              ],
            }
          : {}),
      },

      orderBy,

      take,

      // Only return fields needed by the tenant UI.
      select: {
        id: true,
        title: true,
        description: true,
        propertyType: true,
        furnishing: true,
        amenities: true,
        availability: true,
        price: true,
        address: true,
        city: true,
        bedrooms: true,
        bathrooms: true,
        images: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "Available properties fetched successfully.",
        properties,
        pagination: {
          limit: take,
          returned: properties.length,
        },
      },
      {
        headers: PRIVATE_NO_STORE,
      }
    );
  } catch (error) {
    console.error("Browse properties error:", error);

    return NextResponse.json(
      { error: "Unable to fetch properties. Please try again." },
      {
        status: 500,
        headers: PRIVATE_NO_STORE,
      }
    );
  }
}
