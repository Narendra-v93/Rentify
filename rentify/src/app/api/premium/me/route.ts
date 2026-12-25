import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getPremiumAccess } from "@/lib/premium";

export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request, ["TENANT", "OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          error: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    if (
      auth.user.role !== "TENANT" &&
      auth.user.role !== "OWNER"
    ) {
      return NextResponse.json(
        { error: "Premium access is not available for this account." },
        { status: 403 }
      );
    }

    const premium = await getPremiumAccess(
      auth.user.id,
      auth.user.role
    );

    return NextResponse.json({
      message: "Premium status fetched successfully.",
      premium,
    });
  } catch (error) {
    console.error("Premium status API error:", error);

    return NextResponse.json(
      { error: "Unable to fetch premium status." },
      { status: 500 }
    );
  }
}