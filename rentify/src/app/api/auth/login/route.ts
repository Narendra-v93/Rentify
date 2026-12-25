
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");

  if (origin) {
    try {
      if (new URL(origin).origin !== req.nextUrl.origin) {
        return NextResponse.json(
          { message: "Invalid request origin." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { message: "Invalid request origin." },
        { status: 403 }
      );
    }
  }

  try {
    const body = await req.json().catch(() => null);

    const email =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body?.password === "string" ? body.password : "";

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return NextResponse.json(
        { message: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 }
      );
    }

    const passwordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordValid) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.isBlocked) {
      return NextResponse.json(
        {
          message:
            user.blockReason ||
            "Your account has been blocked. Please contact support.",
          code: "ACCOUNT_BLOCKED",
        },
        { status: 403 }
      );
    }

    const settings = await prisma.adminSettings.findUnique({
      where: { id: "global" },
      select: {
        maintenanceMode: true,
        sessionDurationHours: true,
      },
    });

    if (settings?.maintenanceMode && user.role !== "ADMIN") {
      return NextResponse.json(
        {
          message:
            "Rentify is under maintenance. Please try again later.",
          code: "MAINTENANCE_MODE",
        },
        { status: 503 }
      );
    }

    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
      console.error("JWT_SECRET is missing or too short.");

      return NextResponse.json(
        { message: "Authentication service is not configured." },
        { status: 500 }
      );
    }

    const configuredDuration = settings?.sessionDurationHours;

    const sessionHours =
      typeof configuredDuration === "number" &&
      Number.isInteger(configuredDuration) &&
      configuredDuration >= 1 &&
      configuredDuration <= 720
        ? configuredDuration
        : 168;

    const expiresAt = new Date(
      Date.now() + sessionHours * 60 * 60 * 1000
    );

    // Create a unique session for this device.
    const sessionId = randomUUID();

    await prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        expiresAt,
      },
    });

    let token: string;

    try {
      token = jwt.sign(
        {
          userId: user.id,
          role: user.role,
          sessionId,
        },
        secret,
        {
          algorithm: "HS256",
          issuer: "rentify",
          audience: "rentify",
          expiresIn: `${sessionHours}h`,
        }
      );
    } catch (error) {
      // Remove the session if JWT creation fails.
      await prisma.session.delete({
        where: { id: sessionId },
      });

      throw error;
    }

    const response = NextResponse.json({
      success: true,
      message: "Login successful.",
      expiresInHours: sessionHours,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
      },
    });

    response.cookies.set("rentify_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: sessionHours * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
