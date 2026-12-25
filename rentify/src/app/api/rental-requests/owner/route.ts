
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message },
        { status: auth.status }
      );
    }

    const owner = auth.user;

    const requests = await prisma.rentalRequest.findMany({
      where: {
        property: {
          ownerId: owner.id,
        },
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        property: {
          select: {
            id: true,
            title: true,
            price: true,
            city: true,
            address: true,
            images: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      message: "Rental requests fetched successfully!",
      requests,
    });
  } catch (error) {
    console.error("Owner rental requests error:", error);

    return NextResponse.json(
      { error: "Unable to fetch rental requests." },
      { status: 500 }
    );
  }
}
