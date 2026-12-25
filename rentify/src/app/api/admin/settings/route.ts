
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: Fetch admin settings
export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const settings = await prisma.adminSettings.upsert({
      where: { id: "global" },
      update: {},
      create: { id: "global" },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Admin Settings GET Error:", error);

    return NextResponse.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}

// PATCH: Update admin settings
export async function PATCH(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { message: "Invalid settings data." },
          { status: 400 }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid settings data." },
        { status: 400 }
      );
    }

    const allowedFields = [
      "siteName",
      "logoUrl",
      "supportEmail",
      "allowRegistration",
      "maintenanceMode",
      "minPasswordLength",
      "sessionDurationHours",
    ];

    const updates: Record<string, unknown> = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { message: "No settings provided to update." },
        { status: 400 }
      );
    }

    // Website name validation
    if (
      updates.siteName !== undefined &&
      (typeof updates.siteName !== "string" ||
        updates.siteName.trim().length < 2 ||
        updates.siteName.trim().length > 80)
    ) {
      return NextResponse.json(
        { message: "Website name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    if (updates.siteName !== undefined) {
      updates.siteName = (updates.siteName as string).trim();
    }

    // Logo URL validation
    if (updates.logoUrl !== undefined) {
      if (
        updates.logoUrl !== null &&
        (typeof updates.logoUrl !== "string" ||
          updates.logoUrl.length > 2000)
      ) {
        return NextResponse.json(
          { message: "Invalid logo URL." },
          { status: 400 }
        );
      }

      if (typeof updates.logoUrl === "string") {
        const logoUrl = updates.logoUrl.trim();
        if (logoUrl) {
          try {
            const parsedUrl = new URL(logoUrl);
            if (!["http:", "https:"].includes(parsedUrl.protocol)) {
              throw new Error("Unsupported protocol");
            }
          } catch {
            return NextResponse.json(
              { message: "Logo URL must be a valid HTTP or HTTPS URL." },
              { status: 400 }
            );
          }
        }
        updates.logoUrl = logoUrl || null;
      }
    }

    // Support email validation
    if (updates.supportEmail !== undefined) {
      if (
        typeof updates.supportEmail !== "string" &&
        updates.supportEmail !== null
      ) {
        return NextResponse.json(
          { message: "Invalid support email." },
          { status: 400 }
        );
      }

      if (typeof updates.supportEmail === "string") {
        const email = updates.supportEmail.trim();

        if (email === "") {
          updates.supportEmail = null;
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return NextResponse.json(
            { message: "Please enter a valid support email." },
            { status: 400 }
          );
        } else {
          updates.supportEmail = email;
        }
      }
    }

    // Boolean validation
    for (const field of ["allowRegistration", "maintenanceMode"]) {
      if (
        updates[field] !== undefined &&
        typeof updates[field] !== "boolean"
      ) {
        return NextResponse.json(
          { message: `${field} must be true or false.` },
          { status: 400 }
        );
      }
    }

    // Minimum password length
    if (updates.minPasswordLength !== undefined) {
      if (
        typeof updates.minPasswordLength !== "number" ||
        !Number.isInteger(updates.minPasswordLength) ||
        updates.minPasswordLength < 6 ||
        updates.minPasswordLength > 32
      ) {
        return NextResponse.json(
          { message: "Minimum password length must be between 6 and 32." },
          { status: 400 }
        );
      }
    }

    // Session duration
    if (updates.sessionDurationHours !== undefined) {
      if (
        typeof updates.sessionDurationHours !== "number" ||
        !Number.isInteger(updates.sessionDurationHours) ||
        updates.sessionDurationHours < 1 ||
        updates.sessionDurationHours > 720
      ) {
        return NextResponse.json(
          { message: "Session duration must be between 1 and 720 hours." },
          { status: 400 }
        );
      }
    }

    const settings = await prisma.adminSettings.upsert({
      where: { id: "global" },
      update: updates,
      create: {
        id: "global",
        ...updates,
      },
    });

    return NextResponse.json({
      message: "Settings updated successfully.",
      settings,
    });
  } catch (error) {
    console.error("Admin Settings PATCH Error:", error);

    return NextResponse.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
