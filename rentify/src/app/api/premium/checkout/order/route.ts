
import { randomUUID } from "crypto";
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import {
  getRazorpayClient,
  getRazorpayKeyId,
} from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  await connection();

  // Browser payment mutations must originate from this application.
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== request.nextUrl.origin) {
        return NextResponse.json(
          { error: "Cross-origin request rejected." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }
  }
  try {
    const auth = await authenticateRequest(request, ["TENANT", "OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    // Explicitly narrow the role to PremiumPlanRole.
    if (auth.user.role !== "TENANT" && auth.user.role !== "OWNER") {
      return NextResponse.json(
        { error: "Only Tenant and Owner accounts can purchase Premium." },
        { status: 403 }
      );
    }

    const premiumRole = auth.user.role;

    const parsedBody: unknown = await request.json().catch(() => null);
    const body =
      parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
        ? parsedBody as Record<string, unknown>
        : null;
    const planId =
      typeof body?.planId === "string" ? body.planId.trim() : "";

    if (!planId) {
      return NextResponse.json(
        { error: "A valid Premium plan is required." },
        { status: 400 }
      );
    }

    const plan = await prisma.subscriptionPlan.findFirst({
      where: {
        id: planId,
        role: premiumRole,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        role: true,
        amountPaise: true,
        currency: true,
      },
    });

    if (!plan) {
      return NextResponse.json(
        {
          error: "This Premium plan is not available for your account.",
          code: "PLAN_NOT_AVAILABLE",
        },
        { status: 404 }
      );
    }

    if (plan.amountPaise <= 0 || plan.currency !== "INR") {
      return NextResponse.json(
        { error: "Invalid Premium plan pricing." },
        { status: 400 }
      );
    }

    const receipt = `rentify_${randomUUID().replace(/-/g, "")}`;

    const payment = await prisma.payment.create({
      data: {
        userId: auth.user.id,
        planId: plan.id,
        amountPaise: plan.amountPaise,
        currency: plan.currency,
        status: "CREATED",
        receipt,
      },
      select: {
        id: true,
      },
    });

    try {
      const razorpay = getRazorpayClient();

      const order = await razorpay.orders.create({
        amount: plan.amountPaise,
        currency: plan.currency,
        receipt,
        notes: {
          paymentId: payment.id,
          userId: auth.user.id,
          planId: plan.id,
          planRole: premiumRole,
        },
      });

      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          razorpayOrderId: order.id,
        },
      });

      return NextResponse.json({
        message: "Premium payment order created successfully.",
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          receipt: order.receipt,
        },
        paymentId: payment.id,
        keyId: getRazorpayKeyId(),
        plan: {
          id: plan.id,
          name: plan.name,
          amountPaise: plan.amountPaise,
          currency: plan.currency,
        },
      });
    } catch (error) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          failureReason: "Razorpay order creation failed.",
        },
      });

      throw error;
    }
  } catch (error) {
    console.error("Premium order creation error:", error);

    return NextResponse.json(
      { error: "Unable to create Premium payment order." },
      { status: 500 }
    );
  }
}
