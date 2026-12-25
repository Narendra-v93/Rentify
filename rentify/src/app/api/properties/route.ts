
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { FREE_LIMITS, getPremiumAccess } from "@/lib/premium";
import { readJsonObject } from "@/lib/request-validation";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PROPERTY_TYPES = ["FLAT", "HOUSE", "VILLA", "PG", "ROOM"] as const;

const FURNISHING_TYPES = [
  "FURNISHED",
  "SEMI_FURNISHED",
  "UNFURNISHED",
] as const;

const AVAILABILITY_TYPES = [
  "AVAILABLE",
  "BOOKED",
  "RENTED",
] as const;

// Exact availability type matching Prisma enum.
type PropertyAvailability = (typeof AVAILABILITY_TYPES)[number];

const ALLOWED_AMENITIES = [
  "Parking",
  "Wi-Fi",
  "AC",
  "Lift",
  "Balcony",
  "Security",
  "Water Supply",
] as const;

function isAllowedValue(
  value: unknown,
  allowed: readonly string[]
): value is string {
  return typeof value === "string" && allowed.includes(value);
}

function isAvailability(
  value: unknown
): value is PropertyAvailability {
  return (
    typeof value === "string" &&
    AVAILABILITY_TYPES.includes(value as PropertyAvailability)
  );
}

function isValidAmenities(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item): item is string =>
        typeof item === "string" &&
        ALLOWED_AMENITIES.includes(
          item as (typeof ALLOWED_AMENITIES)[number]
        )
    ) &&
    new Set(value).size === value.length
  );
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

async function verifyOwner(req: NextRequest) {
  const auth = await authenticateRequest(req, ["OWNER"]);

  if (!auth.success) {
    return {
      error: auth.message,
      status: auth.status,
      code: auth.code,
    };
  }

  return {
    owner: auth.user,
  };
}

function authResponse(auth: {
  error?: string;
  status?: number;
  code?: string;
}) {
  return NextResponse.json(
    {
      error: auth.error,
      ...(auth.code ? { code: auth.code } : {}),
    },
    { status: auth.status || 401, headers: NO_STORE }
  );
}

// POST: Add new property
export async function POST(req: NextRequest) {
  try {
    const auth = await verifyOwner(req);

    if ("error" in auth) {
      return authResponse(auth);
    }

    const body = await readJsonObject(req);

    if (!body) {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: NO_STORE }
      );
    }

    const {
      title,
      description,
      propertyType,
      furnishing = "UNFURNISHED",
      availability = "AVAILABLE",
      amenities = [],
      price,
      address,
      city,
      bedrooms,
      bathrooms,
      images,
    } = body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 120 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 5000 ||
      !isAllowedValue(propertyType, PROPERTY_TYPES) ||
      !isAllowedValue(furnishing, FURNISHING_TYPES) ||
      !isAvailability(availability) ||
      !isValidAmenities(amenities) ||
      typeof address !== "string" ||
      !address.trim() ||
      address.trim().length > 300 ||
      typeof city !== "string" ||
      !city.trim() ||
      city.trim().length > 100 ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof bedrooms !== "number" ||
      !Number.isInteger(bedrooms) ||
      bedrooms < 0 ||
      bedrooms > 100 ||
      typeof bathrooms !== "number" ||
      !Number.isInteger(bathrooms) ||
      bathrooms < 0 ||
      bathrooms > 100 ||
      !Array.isArray(images) ||
      images.length === 0 ||
      images.length > 5 ||
      !images.every(
        (url: unknown) =>
          typeof url === "string" &&
          /^https:\/\/res\.cloudinary\.com\//.test(url)
      )
    ) {
      return NextResponse.json(
        { error: "Please enter valid property details and image URLs." },
        { status: 400, headers: NO_STORE }
      );
    }

    const premium = await getPremiumAccess(auth.owner.id, "OWNER");
    const listingLimit = FREE_LIMITS.OWNER.activeListings;

    let result:
      | { limited: true }
      | {
          limited: false;
          property: Awaited<ReturnType<typeof prisma.property.create>>;
        }
      | undefined;

    // Serializable transaction protects the listing limit.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        result = await prisma.$transaction(
          async (tx) => {
            if (!premium.isPremium && availability === "AVAILABLE") {
              const activeCount = await tx.property.count({
                where: {
                  ownerId: auth.owner.id,
                  availability: "AVAILABLE",
                },
              });

              if (activeCount >= listingLimit) {
                return { limited: true as const };
              }
            }

            const property = await tx.property.create({
              data: {
                title: title.trim(),
                description: description.trim(),
                propertyType,
                furnishing,
                availability,
                amenities,
                price,
                address: address.trim(),
                city: city.trim(),
                bedrooms,
                bathrooms,
                images,
                ownerId: auth.owner.id,
              },
            });

            return {
              limited: false as const,
              property,
            };
          },
          {
            isolationLevel: "Serializable",
          }
        );

        break;
      } catch (error) {
        if (hasPrismaCode(error, "P2034") && attempt === 0) {
          continue;
        }

        throw error;
      }
    }

    if (!result) {
      return NextResponse.json(
        { error: "Please try adding the property again." },
        { status: 409, headers: NO_STORE }
      );
    }

    if (result.limited) {
      return NextResponse.json(
        {
          error:
            "Free plan limit reached. You can have only 2 active listings. Upgrade to Owner Premium for unlimited active listings.",
          code: "ACTIVE_LISTING_LIMIT_REACHED",
          limit: listingLimit,
          upgradeRequired: true,
        },
        { status: 403, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        message: "Property added successfully!",
        property: result.property,
      },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    console.error("Add property error:", error);

    return NextResponse.json(
      { error: "Unable to add property. Please try again." },
      { status: 500, headers: NO_STORE }
    );
  }
}

// GET: Fetch owner's properties
export async function GET(req: NextRequest) {
  await connection();

  try {
    const auth = await verifyOwner(req);

    if ("error" in auth) {
      return authResponse(auth);
    }

    const [properties, premium] = await Promise.all([
      prisma.property.findMany({
        where: { ownerId: auth.owner.id },
        orderBy: { createdAt: "desc" },
      }),
      getPremiumAccess(auth.owner.id, "OWNER"),
    ]);

    return NextResponse.json(
      {
        properties,
        limits: {
          isPremium: premium.isPremium,
          activeListingLimit: premium.isPremium
            ? null
            : FREE_LIMITS.OWNER.activeListings,
          activeListings: properties.filter(
            (property) => property.availability === "AVAILABLE"
          ).length,
        },
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Get properties error:", error);

    return NextResponse.json(
      { error: "Failed to fetch properties" },
      { status: 500, headers: NO_STORE }
    );
  }
}

// PUT: Edit existing property
export async function PUT(req: NextRequest) {
  try {
    const auth = await verifyOwner(req);

    if ("error" in auth) {
      return authResponse(auth);
    }

    const body = await readJsonObject(req);

    if (!body) {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: NO_STORE }
      );
    }

    const {
      id,
      title,
      description,
      propertyType,
      price,
      address,
      city,
      bedrooms,
      bathrooms,
      images,
    } = body;

    if (
      typeof id !== "string" ||
      !UUID_PATTERN.test(id) ||
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 120 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 5000 ||
      !isAllowedValue(propertyType, PROPERTY_TYPES) ||
      typeof address !== "string" ||
      !address.trim() ||
      address.trim().length > 300 ||
      typeof city !== "string" ||
      !city.trim() ||
      city.trim().length > 100 ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof bedrooms !== "number" ||
      !Number.isInteger(bedrooms) ||
      bedrooms < 0 ||
      bedrooms > 100 ||
      typeof bathrooms !== "number" ||
      !Number.isInteger(bathrooms) ||
      bathrooms < 0 ||
      bathrooms > 100 ||
      !Array.isArray(images) ||
      images.length === 0 ||
      images.length > 5 ||
      !images.every(
        (url: unknown) =>
          typeof url === "string" &&
          /^https:\/\/res\.cloudinary\.com\//.test(url)
      )
    ) {
      return NextResponse.json(
        { error: "Please enter valid property details." },
        { status: 400, headers: NO_STORE }
      );
    }

    const existingProperty = await prisma.property.findFirst({
      where: {
        id,
        ownerId: auth.owner.id,
      },
    });

    if (!existingProperty) {
      return NextResponse.json(
        { error: "Property not found or access denied." },
        { status: 404, headers: NO_STORE }
      );
    }

    const furnishing =
      body.furnishing === undefined
        ? existingProperty.furnishing
        : body.furnishing;

    const amenities =
      body.amenities === undefined
        ? existingProperty.amenities
        : body.amenities;

    const availability =
      body.availability === undefined
        ? existingProperty.availability
        : body.availability;

    if (
      !isAllowedValue(furnishing, FURNISHING_TYPES) ||
      !isValidAmenities(amenities) ||
      !isAvailability(availability)
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid furnishing, availability status or amenities.",
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const updatedProperty = await prisma.property.update({
      where: { id },
      data: {
        title: title.trim(),
        description: description.trim(),
        propertyType,
        furnishing,
        availability,
        amenities,
        price,
        address: address.trim(),
        city: city.trim(),
        bedrooms,
        bathrooms,
        images,
      },
    });

    return NextResponse.json(
      {
        message: "Property updated successfully!",
        property: updatedProperty,
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Update property error:", error);

    return NextResponse.json(
      { error: "Unable to update property." },
      { status: 500, headers: NO_STORE }
    );
  }
}

// DELETE: Delete owner's property
export async function DELETE(req: NextRequest) {
  try {
    const auth = await verifyOwner(req);

    if ("error" in auth) {
      return authResponse(auth);
    }

    const body = await readJsonObject(req);

    if (!body) {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: NO_STORE }
      );
    }

    const { id } = body;

    if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: "Valid property ID is required." },
        { status: 400, headers: NO_STORE }
      );
    }

    const existingProperty = await prisma.property.findFirst({
      where: {
        id,
        ownerId: auth.owner.id,
      },
    });

    if (!existingProperty) {
      return NextResponse.json(
        { error: "Property not found or access denied." },
        { status: 404, headers: NO_STORE }
      );
    }

    const [
      requestCount,
      visitCount,
      favoriteCount,
      reviewCount,
      reportCount,
    ] = await Promise.all([
      prisma.rentalRequest.count({ where: { propertyId: id } }),
      prisma.propertyVisit.count({ where: { propertyId: id } }),
      prisma.favorite.count({ where: { propertyId: id } }),
      prisma.review.count({ where: { propertyId: id } }),
      prisma.report.count({ where: { propertyId: id } }),
    ]);

    if (
      requestCount +
        visitCount +
        favoriteCount +
        reviewCount +
        reportCount >
      0
    ) {
      return NextResponse.json(
        {
          error:
            "This property has rental activity or saved records. Mark it as RENTED or BOOKED instead of deleting it.",
        },
        { status: 409, headers: NO_STORE }
      );
    }

    await prisma.property.delete({
      where: { id },
    });

    return NextResponse.json(
      { message: "Property deleted successfully!" },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Delete property error:", error);

    return NextResponse.json(
      { error: "Unable to delete property." },
      { status: 500, headers: NO_STORE }
    );
  }
}
