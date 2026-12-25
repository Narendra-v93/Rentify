
import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";

const JWT_SECRET = process.env.JWT_SECRET;

export type AuthUser = {
  id: string;
  email: string;
  role: "ADMIN" | "OWNER" | "TENANT";
};

type JwtPayload = {
  userId?: string;
  id?: string;
  email?: string;
  role?: string;
  sessionId?: string;
  exp?: number;
};

export type AuthResult =
  | { success: true; user: AuthUser }
  | {
      success: false;
      status: number;
      message: string;
      code: string;
    };

function unauthorized(
  message = "Session expired or invalid. Please login again.",
  code = "INVALID_TOKEN"
): AuthResult {
  return {
    success: false,
    status: 401,
    message,
    code,
  };
}

export async function authenticateRequest(
  request: NextRequest,
  allowedRoles?: AuthUser["role"][]
): Promise<AuthResult> {
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    console.error("JWT_SECRET is missing or too short.");

    return {
      success: false,
      status: 500,
      message: "Authentication service is not configured.",
      code: "AUTH_CONFIG_ERROR",
    };
  }

  const authorization = request.headers.get("authorization");

  const bearerToken = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : null;

  const cookieToken = request.cookies.get("rentify_token")?.value;

  const tokens = [
    ...new Set(
      [bearerToken, cookieToken].filter(
        (token): token is string => Boolean(token)
      )
    ),
  ];

  if (tokens.length === 0) {
    return {
      success: false,
      status: 401,
      message: "Please login to continue.",
      code: "UNAUTHORIZED",
    };
  }

  for (const token of tokens) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, {
        algorithms: ["HS256"],
        issuer: "rentify",
        audience: "rentify",
      }) as JwtPayload;

      const userId = decoded.userId || decoded.id;
      const sessionId = decoded.sessionId;

      // Session-based tokens are mandatory.
      if (
        !userId ||
        !sessionId ||
        typeof sessionId !== "string" ||
        !decoded.exp ||
        decoded.exp <= Math.floor(Date.now() / 1000)
      ) {
        continue;
      }

      const session = await prisma.session.findUnique({
        where: { id: sessionId },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
          revokedAt: true,
        },
      });

      if (
        !session ||
        session.userId !== userId ||
        session.revokedAt ||
        session.expiresAt <= new Date()
      ) {
        continue;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          role: true,
          isBlocked: true,
          blockReason: true,
        },
      });

      if (!user) {
        continue;
      }

      if (user.isBlocked) {
        return {
          success: false,
          status: 403,
          message:
            user.blockReason || "Your account has been blocked.",
          code: "ACCOUNT_BLOCKED",
        };
      }

      if (decoded.role && decoded.role !== user.role) {
        continue;
      }

      if (
        allowedRoles &&
        !allowedRoles.includes(user.role as AuthUser["role"])
      ) {
        return {
          success: false,
          status: 403,
          message: "You are not authorized to access this resource.",
          code: "FORBIDDEN",
        };
      }

      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          role: user.role as AuthUser["role"],
        },
      };
    } catch {
      // Try the next available token without logging token data.
      continue;
    }
  }

  return unauthorized();
}
