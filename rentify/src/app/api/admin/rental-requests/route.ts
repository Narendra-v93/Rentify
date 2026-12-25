
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    // Verify HttpOnly cookie / authentication and ADMIN role.
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";

    const allowedStatuses = [
      "ALL",
      "PENDING",
      "ACCEPTED",
      "REJECTED",
    ];

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Invalid request status." },
        { status: 400 }
      );
    }

    if (search.length > 100) {
      return NextResponse.json(
        { error: "Search query is too long." },
        { status: 400 }
      );
    }

    const where: any = {};

    if (status !== "ALL") {
      where.status = status;
    }

    if (search) {
      where.OR = [
        {
          tenant: {
            is: {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          tenant: {
            is: {
              email: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          property: {
            is: {
              title: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          property: {
            is: {
              city: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
        {
          property: {
            is: {
              owner: {
                is: {
                  name: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
          },
        },
        {
          property: {
            is: {
              owner: {
                is: {
                  email: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
          },
        },
      ];
    }

    const [requests, total, pending, accepted, rejected] =
      await Promise.all([
        prisma.rentalRequest.findMany({
          where,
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
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        }),

        prisma.rentalRequest.count({ where }),

        prisma.rentalRequest.count({
          where: { ...where, status: "PENDING" },
        }),

        prisma.rentalRequest.count({
          where: { ...where, status: "ACCEPTED" },
        }),

        prisma.rentalRequest.count({
          where: { ...where, status: "REJECTED" },
        }),
      ]);

    return NextResponse.json({
      message: "Rental requests fetched successfully.",
      requests,
      stats: {
        total,
        pending,
        accepted,
        rejected,
      },
    });
  } catch (error) {
    console.error("Admin rental requests error:", error);

    return NextResponse.json(
      { error: "Unable to fetch rental requests." },
      { status: 500 }
    );
  }
}
