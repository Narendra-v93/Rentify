
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(request: NextRequest) {
  await connection();

  try {
    const auth = await authenticateRequest(request, ["OWNER"]);

    // Iske baad tumhara existing API code same rahega.

    if (!auth.success) {
      return NextResponse.json(
        {
          message: auth.message,
          ...(auth.code ? { code: auth.code } : {}),
        },
        { status: auth.status, headers: NO_STORE }
      );
    }

    const ownerId = auth.user.id;
    const now = new Date();

    const [
      totalProperties,
      availableProperties,
      bookedProperties,
      rentedProperties,
      pendingRequests,
      acceptedRequests,
      rejectedRequests,
      pendingVisits,
      acceptedVisits,
      rejectedVisits,
      premiumSubscription,
      recentRentalRequests,
      recentVisits,
    ] = await Promise.all([
      prisma.property.count({ where: { ownerId } }),
      prisma.property.count({ where: { ownerId, availability: "AVAILABLE" } }),
      prisma.property.count({ where: { ownerId, availability: "BOOKED" } }),
      prisma.property.count({ where: { ownerId, availability: "RENTED" } }),

      prisma.rentalRequest.count({
        where: { property: { ownerId }, status: "PENDING" },
      }),
      prisma.rentalRequest.count({
        where: { property: { ownerId }, status: "ACCEPTED" },
      }),
      prisma.rentalRequest.count({
        where: { property: { ownerId }, status: "REJECTED" },
      }),

      prisma.propertyVisit.count({
        where: { property: { ownerId }, status: "PENDING" },
      }),
      prisma.propertyVisit.count({
        where: { property: { ownerId }, status: "ACCEPTED" },
      }),
      prisma.propertyVisit.count({
        where: { property: { ownerId }, status: "REJECTED" },
      }),

      prisma.subscription.findFirst({
        where: {
          userId: ownerId,
          status: "ACTIVE",
          startsAt: { lte: now },
          endsAt: { gt: now },
          plan: { role: "OWNER" },
        },
        include: {
          plan: {
            select: {
              name: true,
              interval: true,
            },
          },
        },
        orderBy: { endsAt: "desc" },
      }),

      prisma.rentalRequest.findMany({
        where: { property: { ownerId } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          tenant: { select: { name: true } },
          property: { select: { title: true } },
        },
      }),

      prisma.propertyVisit.findMany({
        where: { property: { ownerId } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          visitDate: true,
          tenant: { select: { name: true } },
          property: { select: { title: true } },
        },
      }),
    ]);

    const recentActivity = [
      ...recentRentalRequests.map((item) => ({
        id: `rental-${item.id}`,
        type: "RENTAL_REQUEST",
        status: item.status,
        personName: item.tenant.name,
        propertyTitle: item.property.title,
        createdAt: item.createdAt,
      })),
      ...recentVisits.map((item) => ({
        id: `visit-${item.id}`,
        type: "PROPERTY_VISIT",
        status: item.status,
        personName: item.tenant.name,
        propertyTitle: item.property.title,
        createdAt: item.createdAt,
        visitDate: item.visitDate,
      })),
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      )
      .slice(0, 8);

    return NextResponse.json({
      stats: {
        properties: {
          total: totalProperties,
          available: availableProperties,
          booked: bookedProperties,
          rented: rentedProperties,
        },
        rentalRequests: {
          pending: pendingRequests,
          accepted: acceptedRequests,
          rejected: rejectedRequests,
          total: pendingRequests + acceptedRequests + rejectedRequests,
        },
        visits: {
          pending: pendingVisits,
          accepted: acceptedVisits,
          rejected: rejectedVisits,
          total: pendingVisits + acceptedVisits + rejectedVisits,
        },
      },
      premium: premiumSubscription
        ? {
            isActive: true,
            planName: premiumSubscription.plan.name,
            interval: premiumSubscription.plan.interval,
            startsAt: premiumSubscription.startsAt,
            endsAt: premiumSubscription.endsAt,
          }
        : {
            isActive: false,
            planName: null,
            interval: null,
            startsAt: null,
            endsAt: null,
          },
      recentActivity,
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("Owner stats error:", error);

    return NextResponse.json(
      { message: "Failed to fetch dashboard statistics." },
      { status: 500 }
    );
  }
}
