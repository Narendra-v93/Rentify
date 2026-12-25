
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { FREE_LIMITS, getPremiumAccess } from "@/lib/premium";
import { readJsonObject } from "@/lib/request-validation";

// export const dynamic = "force-dynamic";

const TENANT_FAVORITE_LIMIT = FREE_LIMITS.TENANT.favorites;

// GET: Fetch all favorites of logged-in tenant
export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const [favorites, premium] = await Promise.all([
      prisma.favorite.findMany({
        where: { userId: auth.user.id },
        include: {
          property: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
      getPremiumAccess(auth.user.id, "TENANT"),
    ]);

    return NextResponse.json({
      message: "Favorites fetched successfully!",
      favorites,
      limits: {
        isPremium: premium.isPremium,
        favoriteLimit: premium.isPremium
          ? null
          : TENANT_FAVORITE_LIMIT,
        favoriteCount: favorites.length,
      },
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("Get favorites error:", error);

    return NextResponse.json(
      { error: "Unable to fetch favorites." },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  }
}

// POST: Add a property to favorites
export async function POST(req: NextRequest) {
  await connection();

  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const body = await readJsonObject(req);
    const propertyId = body?.propertyId;

    if (
      typeof propertyId !== "string" ||
      !propertyId.trim()
    ) {
      return NextResponse.json(
        { error: "Valid property ID is required." },
        { status: 400 }
      );
    }

    const property = await prisma.property.findFirst({
      where: {
        id: propertyId,
        availability: "AVAILABLE",
        owner: {
          role: "OWNER",
          isBlocked: false,
        },
      },
      select: {
        id: true,
      },
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found." },
        { status: 404 }
      );
    }

    const premium = await getPremiumAccess(
      auth.user.id,
      "TENANT"
    );

    // Serializable transaction helps prevent concurrent requests
    // from exceeding the free user's favorite limit.
    let result:
      | {
          type: "success";
          favorite: {
            id: string;
            userId: string;
            propertyId: string;
            createdAt: Date;
          };
          favoriteCount: number;
          alreadyExists: boolean;
        }
      | {
          type: "limit";
          favoriteCount: number;
        }
      | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        result = await prisma.$transaction(
          async (tx) => {
            const existingFavorite = await tx.favorite.findUnique({
              where: {
                userId_propertyId: {
                  userId: auth.user.id,
                  propertyId,
                },
              },
            });

            if (existingFavorite) {
              const favoriteCount = await tx.favorite.count({
                where: {
                  userId: auth.user.id,
                },
              });

              return {
                type: "success" as const,
                favorite: existingFavorite,
                favoriteCount,
                alreadyExists: true,
              };
            }

            const favoriteCount = await tx.favorite.count({
              where: {
                userId: auth.user.id,
              },
            });

            if (
              !premium.isPremium &&
              favoriteCount >= TENANT_FAVORITE_LIMIT
            ) {
              return {
                type: "limit" as const,
                favoriteCount,
              };
            }

            const favorite = await tx.favorite.create({
              data: {
                userId: auth.user.id,
                propertyId,
              },
            });

            return {
              type: "success" as const,
              favorite,
              favoriteCount: favoriteCount + 1,
              alreadyExists: false,
            };
          },
          {
            isolationLevel: "Serializable",
          }
        );

        break;
      } catch (error) {
        const isSerializationConflict =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2034";

        if (isSerializationConflict && attempt === 0) {
          continue;
        }

        throw error;
      }
    }

    if (!result) {
      return NextResponse.json(
        {
          error: "Unable to add favorite. Please try again.",
        },
        { status: 503 }
      );
    }

    if (result.type === "limit") {
      return NextResponse.json(
        {
          error: "Free favorite limit reached.",
          code: "FAVORITE_LIMIT_REACHED",
          message:
            "Free accounts can save up to 10 favorite properties. Upgrade to Premium for unlimited favorites.",
          favoriteCount: result.favoriteCount,
          favoriteLimit: TENANT_FAVORITE_LIMIT,
          upgradeRequired: true,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: result.alreadyExists
        ? "Property is already in your favorites."
        : "Property added to favorites!",
      favorite: result.favorite,
      alreadyExists: result.alreadyExists,
      limits: {
        isPremium: premium.isPremium,
        favoriteCount: result.favoriteCount,
        favoriteLimit: premium.isPremium
          ? null
          : TENANT_FAVORITE_LIMIT,
      },
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("Add favorite error:", error);

    return NextResponse.json(
      { error: "Unable to add favorite." },
      { status: 500 }
    );
  }
}

// DELETE: Remove a property from favorites
export async function DELETE(req: NextRequest) {
  await connection();

  try {
    const auth = await authenticateRequest(req, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const body = await readJsonObject(req);
    const propertyId = body?.propertyId;

    if (
      typeof propertyId !== "string" ||
      !propertyId.trim()
    ) {
      return NextResponse.json(
        { error: "Valid property ID is required." },
        { status: 400 }
      );
    }

    const result = await prisma.favorite.deleteMany({
      where: {
        userId: auth.user.id,
        propertyId,
      },
    });

    return NextResponse.json({
      message:
        result.count > 0
          ? "Property removed from favorites!"
          : "Property was not in favorites.",
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("Remove favorite error:", error);

    return NextResponse.json(
      { error: "Unable to remove favorite." },
      { status: 500 }
    );
  }
}
