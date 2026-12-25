
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_FILTER_STATUSES = [
  "PENDING",
  "REVIEWED",
  "RESOLVED",
  "DISMISSED",
] as const;

const VALID_UPDATE_STATUSES = [
  "REVIEWED",
  "RESOLVED",
  "DISMISSED",
] as const;

type ReportStatus = (typeof VALID_FILTER_STATUSES)[number];
type UpdateReportStatus = (typeof VALID_UPDATE_STATUSES)[number];

function isValidFilterStatus(value: string): value is ReportStatus {
  return VALID_FILTER_STATUSES.includes(value as ReportStatus);
}

function isValidUpdateStatus(value: unknown): value is UpdateReportStatus {
  return (
    typeof value === "string" &&
    VALID_UPDATE_STATUSES.includes(value as UpdateReportStatus)
  );
}

// GET: Fetch all reports
export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const status = req.nextUrl.searchParams.get("status") || "ALL";
    const search = req.nextUrl.searchParams.get("search")?.trim() || "";

    if (status !== "ALL" && !isValidFilterStatus(status)) {
      return NextResponse.json(
        { error: "Invalid report status." },
        { status: 400 }
      );
    }

    if (search.length > 100) {
      return NextResponse.json(
        { error: "Search query is too long." },
        { status: 400 }
      );
    }

    const reports = await prisma.report.findMany({
      where: {
        ...(status !== "ALL" ? { status } : {}),
        ...(search
          ? {
              OR: [
                { reason: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
                {
                  reporter: {
                    name: { contains: search, mode: "insensitive" },
                  },
                },
                {
                  reporter: {
                    email: { contains: search, mode: "insensitive" },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        reporter: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        resolver: {
          select: {
            id: true,
            name: true,
          },
        },
        property: {
          select: {
            id: true,
            title: true,
            city: true,
            address: true,
          },
        },
        review: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            property: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const counts = await prisma.report.groupBy({
      by: ["status"],
      _count: { _all: true },
    });

    const summary = {
      total: counts.reduce((sum, item) => sum + item._count._all, 0),
      pending:
        counts.find((item) => item.status === "PENDING")?._count._all || 0,
      reviewed:
        counts.find((item) => item.status === "REVIEWED")?._count._all || 0,
      resolved:
        counts.find((item) => item.status === "RESOLVED")?._count._all || 0,
      dismissed:
        counts.find((item) => item.status === "DISMISSED")?._count._all || 0,
    };

    return NextResponse.json({ reports, summary });
  } catch (error) {
    console.error("Admin get reports error:", error);

    return NextResponse.json(
      { error: "Unable to fetch reports." },
      { status: 500 }
    );
  }
}

// PATCH: Update report status and admin note
export async function PATCH(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    let body: Record<string, unknown>;

    try {
      const parsedBody: unknown = await req.json();

      if (
        !parsedBody ||
        typeof parsedBody !== "object" ||
        Array.isArray(parsedBody)
      ) {
        return NextResponse.json(
          { error: "Invalid request body." },
          { status: 400 }
        );
      }

      body = parsedBody as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const reportId =
      typeof body.reportId === "string" ? body.reportId.trim() : "";

    const status = body.status;

    const hasAdminNote = Object.prototype.hasOwnProperty.call(
      body,
      "adminNote"
    );

    const adminNote =
      typeof body.adminNote === "string" ? body.adminNote.trim() : "";

    if (!reportId || reportId.length > 191) {
      return NextResponse.json(
        { error: "A valid report ID is required." },
        { status: 400 }
      );
    }

    if (!isValidUpdateStatus(status)) {
      return NextResponse.json(
        { error: "Invalid report status." },
        { status: 400 }
      );
    }

    if (hasAdminNote && typeof body.adminNote !== "string") {
      return NextResponse.json(
        { error: "Admin note must be text." },
        { status: 400 }
      );
    }

    if (adminNote.length > 1000) {
      return NextResponse.json(
        { error: "Admin note cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    const existingReport = await prisma.report.findUnique({
      where: { id: reportId },
      select: { id: true },
    });

    if (!existingReport) {
      return NextResponse.json(
        { error: "Report not found." },
        { status: 404 }
      );
    }

    const report = await prisma.report.update({
      where: { id: reportId },
      data: {
        status,
        ...(hasAdminNote ? { adminNote: adminNote || null } : {}),
        resolverId: auth.user.id,
        resolvedAt:
          status === "RESOLVED" || status === "DISMISSED"
            ? new Date()
            : null,
      },
      include: {
        reporter: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        property: {
          select: {
            id: true,
            title: true,
            city: true,
          },
        },
        review: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            property: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      message: "Report updated successfully!",
      report,
    });
  } catch (error) {
    console.error("Admin update report error:", error);

    return NextResponse.json(
      { error: "Unable to update report." },
      { status: 500 }
    );
  }
}
