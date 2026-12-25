
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request, ["TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const requests = await prisma.rentalRequest.findMany({
      where: {
        tenantId: auth.user.id,
      },
      include: {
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

    return NextResponse.json(
      {
        message: "Rental requests fetched successfully.",
        requests,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Tenant rental requests error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
