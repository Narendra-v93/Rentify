
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    // Verify authentication, current database role and blocked status.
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
        { error: "Invalid visit status." },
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

    const [visits, total, pending, accepted, rejected] =
      await Promise.all([
        prisma.propertyVisit.findMany({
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

        prisma.propertyVisit.count({ where }),

        prisma.propertyVisit.count({
          where: { ...where, status: "PENDING" },
        }),

        prisma.propertyVisit.count({
          where: { ...where, status: "ACCEPTED" },
        }),

        prisma.propertyVisit.count({
          where: { ...where, status: "REJECTED" },
        }),
      ]);

    return NextResponse.json({
      message: "Visit requests fetched successfully.",
      visits,
      stats: {
        total,
        pending,
        accepted,
        rejected,
      },
    });
  } catch (error) {
    console.error("Admin visit requests error:", error);

    return NextResponse.json(
      { error: "Unable to fetch visit requests." },
      { status: 500 }
    );
  }
}
