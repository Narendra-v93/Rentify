
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";



export async function POST(req: NextRequest) {
  try {
    // Validate request body
    let body: Record<string, unknown>;

    try {
      const parsed: unknown = await req.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid request body." },
          { status: 400 }
        );
      }

      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request." },
        { status: 400 }
      );
    }

    const { name, email, password, role, phone } = body;

    // Required fields
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof role !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Name, email, password and role are required.",
        },
        { status: 400 }
      );
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Validate name and email
    if (cleanName.length < 2 || cleanName.length > 100) {
      return NextResponse.json(
        { success: false, message: "Name must be 2 to 100 characters." },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail) || cleanEmail.length > 254) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Public signup must never create ADMIN accounts
    if (role !== "TENANT" && role !== "OWNER") {
      return NextResponse.json(
        { success: false, message: "Invalid account role." },
        { status: 400 }
      );
    }

    // Check password length from admin settings
    const settings = await prisma.adminSettings.findUnique({
      where: { id: "global" },
      select: {
        allowRegistration: true,
        minPasswordLength: true,
      },
    });

    if (settings?.allowRegistration === false) {
      return NextResponse.json(
        {
          success: false,
          message: "New registrations are currently disabled.",
        },
        { status: 403 }
      );
    }

    const minPasswordLength = Math.max(
      8,
      settings?.minPasswordLength ?? 8
    );

    if (
      password.length < minPasswordLength ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            `Password must be at least ${minPasswordLength} characters ` +
            "and must not exceed bcrypt's 72-byte limit.",
        },
        { status: 400 }
      );
    }

    // Validate optional phone
    let cleanPhone: string | null = null;

    if (phone !== undefined && phone !== null && phone !== "") {
      if (typeof phone !== "string" || phone.trim().length > 20) {
        return NextResponse.json(
          { success: false, message: "Invalid phone number." },
          { status: 400 }
        );
      }

      cleanPhone = phone.trim() || null;
    }

    // Check whether email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists. Please login.",
        },
        { status: 409 }
      );
    }

    // Hash password before saving
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create actual user in database
    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        phone: cleanPhone,
        role: role as "TENANT" | "OWNER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully. Please login.",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    // Handle duplicate email safely (including concurrent signups)
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists. Please login.",
        },
        { status: 409 }
      );
    }

    console.error("Signup API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create account. Please try again.",
      },
      { status: 500 }
    );
  }
}
