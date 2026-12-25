
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

type JwtPayload = {
  userId?: string;
  sessionId?: string;
};

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");

  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) {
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
    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
      console.error("JWT_SECRET is missing or too short.");

      return NextResponse.json(
        { message: "Authentication service is not configured." },
        { status: 500 }
      );
    }

    const authorization = request.headers.get("authorization");

    const bearerToken = authorization?.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : null;

    const cookieToken = request.cookies.get("rentify_token")?.value;

    // Prefer the browser session cookie.
    const token = cookieToken || bearerToken;

    if (token) {
      try {
        const decoded = jwt.verify(token, secret, {
          algorithms: ["HS256"],
          issuer: "rentify",
          audience: "rentify",
        }) as JwtPayload;

        if (
          typeof decoded.userId === "string" &&
          typeof decoded.sessionId === "string"
        ) {
          await prisma.session.updateMany({
            where: {
              id: decoded.sessionId,
              userId: decoded.userId,
              revokedAt: null,
            },
            data: {
              revokedAt: new Date(),
            },
          });
        }
      } catch {
        // An invalid or expired token cannot identify a session.
        // The browser cookie will still be cleared below.
      }
    }

    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully.",
    });

    response.cookies.set("rentify_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error("Logout error:", error);

    return NextResponse.json(
      { message: "Unable to logout. Please try again." },
      { status: 500 }
    );
  }
}
