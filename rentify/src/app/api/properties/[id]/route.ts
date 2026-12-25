import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();

  try {
    const auth = await authenticateRequest(req, ["TENANT"]);
    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status, headers: NO_STORE }
      );
    }

    const { id } = await context.params;
    if (!UUID_PATTERN.test(id)) {
      return NextResponse.json(
        { error: "Property not found." },
        { status: 404, headers: NO_STORE }
      );
    }

    // Only currently available listings from active owner accounts are visible to tenants.
    const property = await prisma.property.findFirst({
      where: {
        id,
        availability: "AVAILABLE",
        owner: { role: "OWNER", isBlocked: false },
      },
      include: {
        owner: {
          select: { id: true, name: true, phone: true, role: true },
        },
      },
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found or no longer available." },
        { status: 404, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      { message: "Property details fetched successfully.", property },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("Property details error:", error);
    return NextResponse.json(
      { error: "Unable to fetch property details." },
      { status: 500, headers: NO_STORE }
    );
  }
}
