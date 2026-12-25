
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const MAINTENANCE_CACHE_TTL_MS = 3_000;

type MaintenanceCache = {
  maintenanceMode: boolean;
  expiresAt: number;
};

const globalForMaintenance = globalThis as typeof globalThis & {
  rentifyMaintenanceCache?: MaintenanceCache;
};

async function getMaintenanceMode(): Promise<boolean> {
  const now = Date.now();
  const cached = globalForMaintenance.rentifyMaintenanceCache;

  // Reuse a recently fetched setting instead of querying the database
  // for every incoming request.
  if (cached && now < cached.expiresAt) {
    return cached.maintenanceMode;
  }

  // Cache only successful database reads.
  const settings = await prisma.adminSettings.findUnique({
    where: { id: "global" },
    select: { maintenanceMode: true },
  });

  const maintenanceMode = settings?.maintenanceMode ?? false;

  globalForMaintenance.rentifyMaintenanceCache = {
    maintenanceMode,
    expiresAt: now + MAINTENANCE_CACHE_TTL_MS,
  };

  return maintenanceMode;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow maintenance page and admin pages.
  if (
    pathname === "/maintenance" ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin")
  ) {
    return NextResponse.next();
  }

  // Allow login and signup pages to open.
  if (pathname === "/login" || pathname === "/signup") {
    return NextResponse.next();
  }

  // Allow authentication APIs even during maintenance.
  if (
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/auth/me"
  ) {
    return NextResponse.next();
  }

  try {
    const maintenanceMode = await getMaintenanceMode();

    if (!maintenanceMode) {
      return NextResponse.next();
    }

    // Block normal API requests during maintenance.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          message:
            "Rentify is temporarily under maintenance. Please try again later.",
          code: "MAINTENANCE_MODE",
        },
        { status: 503 }
      );
    }

    return NextResponse.redirect(
      new URL("/maintenance", request.url)
    );
  } catch (error) {
    console.error("Maintenance mode check failed:", error);

    // Preserve fail-closed behavior if the setting cannot be checked.
    return NextResponse.json(
      {
        message: "Service temporarily unavailable. Please try again later.",
      },
      { status: 503 }
    );
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
