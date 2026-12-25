
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request, ["TENANT", "OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    if (auth.user.role !== "TENANT" && auth.user.role !== "OWNER") {
      return NextResponse.json(
        { error: "Premium plans are not available for this account." },
        { status: 403 }
      );
    }

    const premiumRole = auth.user.role;

    const plans = await prisma.subscriptionPlan.findMany({
      where: {
        role: premiumRole,
        isActive: true,
      },
      orderBy: {
        displayOrder: "asc",
      },
      select: {
        id: true,
        name: true,
        slug: true,
        role: true,
        interval: true,
        amountPaise: true,
        currency: true,
        durationDays: true,
        features: true,
      },
    });

    return NextResponse.json({
      success: true,
      plans,
    });
  } catch (error) {
    console.error("Premium plans API error:", error);

    return NextResponse.json(
      { error: "Unable to load Premium plans." },
      { status: 500 }
    );
  }
}
