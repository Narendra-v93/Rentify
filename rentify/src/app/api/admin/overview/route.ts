
import { connection, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req, ["ADMIN"]);

    if (!auth.success) {
      return NextResponse.json(
        {
          message: auth.message,
          code: auth.code,
        },
        { status: auth.status }
      );
    }

    const [
      totalUsers,
      totalOwners,
      totalTenants,
      totalProperties,
      availableProperties,
      bookedProperties,
      rentedProperties,
      totalRentalRequests,
      pendingRentalRequests,
      acceptedRentalRequests,
      rejectedRentalRequests,
      totalVisits,
      pendingVisits,
      acceptedVisits,
      rejectedVisits,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "OWNER" } }),
      prisma.user.count({ where: { role: "TENANT" } }),
      prisma.property.count(),
      prisma.property.count({ where: { availability: "AVAILABLE" } }),
      prisma.property.count({ where: { availability: "BOOKED" } }),
      prisma.property.count({ where: { availability: "RENTED" } }),
      prisma.rentalRequest.count(),
      prisma.rentalRequest.count({ where: { status: "PENDING" } }),
      prisma.rentalRequest.count({ where: { status: "ACCEPTED" } }),
      prisma.rentalRequest.count({ where: { status: "REJECTED" } }),
      prisma.propertyVisit.count(),
      prisma.propertyVisit.count({ where: { status: "PENDING" } }),
      prisma.propertyVisit.count({ where: { status: "ACCEPTED" } }),
      prisma.propertyVisit.count({ where: { status: "REJECTED" } }),
    ]);

    return NextResponse.json({
      message: "Admin overview fetched successfully.",
      stats: {
        users: {
          total: totalUsers,
          owners: totalOwners,
          tenants: totalTenants,
        },
        properties: {
          total: totalProperties,
          available: availableProperties,
          booked: bookedProperties,
          rented: rentedProperties,
        },
        rentalRequests: {
          total: totalRentalRequests,
          pending: pendingRentalRequests,
          accepted: acceptedRentalRequests,
          rejected: rejectedRentalRequests,
        },
        visits: {
          total: totalVisits,
          pending: pendingVisits,
          accepted: acceptedVisits,
          rejected: rejectedVisits,
        },
      },
    });
  } catch (error) {
    console.error("Admin overview error:", error);

    return NextResponse.json(
      { message: "Unable to fetch admin overview." },
      { status: 500 }
    );
  }
}
