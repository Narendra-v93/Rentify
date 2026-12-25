
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

// Get notifications
export async function GET(request: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(request);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const userId = auth.user.id;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return NextResponse.json(
      { notifications, unreadCount },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Notifications GET error:", error);

    return NextResponse.json(
      { message: "Unable to fetch notifications." },
      { status: 500 }
    );
  }
}

// Mark notifications as read
export async function PATCH(request: NextRequest) {
  // Cookie-authenticated mutations must reject cross-origin browser requests.
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) {
        return NextResponse.json(
          { message: "Cross-origin request rejected." },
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

  await connection();

  try {
    const auth = await authenticateRequest(request);

    if (!auth.success) {
      return NextResponse.json(
        { message: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const userId = auth.user.id;
    const body = await readJsonObject(request);

    if (!body) {
      return NextResponse.json(
        { message: "A valid JSON object is required." },
        { status: 400 }
      );
    }

    if (body.markAll === true) {
      await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });

      return NextResponse.json(
        {
          message: "All notifications marked as read.",
          unreadCount: 0,
        },
        { headers: { "Cache-Control": "private, no-store, max-age=0" } }
      );
    }

    const notificationId =
      typeof body.id === "string"
        ? body.id
        : typeof body.notificationId === "string"
          ? body.notificationId
          : null;

    if (!notificationId) {
      return NextResponse.json(
        { message: "Notification ID is required." },
        { status: 400 }
      );
    }

    const result = await prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    if (result.count === 0) {
      const notification = await prisma.notification.findFirst({
        where: { id: notificationId, userId },
      });

      if (!notification) {
        return NextResponse.json(
          { message: "Notification not found." },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      { message: "Notification marked as read." },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Notifications PATCH error:", error);

    return NextResponse.json(
      { message: "Unable to update notifications." },
      { status: 500 }
    );
  }
}
