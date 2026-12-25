
import { createHmac, timingSafeEqual } from "crypto";
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { getRazorpayClient } from "@/lib/razorpay";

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

    // Explicitly narrow the role for Prisma enum compatibility.
    if (auth.user.role !== "TENANT" && auth.user.role !== "OWNER") {
      return NextResponse.json(
        {
          error: "Only Tenant and Owner accounts can verify Premium payments.",
        },
        { status: 403 }
      );
    }

    const premiumRole = auth.user.role;
    const userId = auth.user.id;

    const parsedBody: unknown = await request.json().catch(() => null);
    const body =
      parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
        ? parsedBody as Record<string, unknown>
        : null;

    const paymentId =
      typeof body?.paymentId === "string" ? body.paymentId.trim() : "";

    const razorpayOrderId =
      typeof body?.razorpay_order_id === "string"
        ? body.razorpay_order_id.trim()
        : "";

    const razorpayPaymentId =
      typeof body?.razorpay_payment_id === "string"
        ? body.razorpay_payment_id.trim()
        : "";

    const razorpaySignature =
      typeof body?.razorpay_signature === "string"
        ? body.razorpay_signature.trim()
        : "";

    if (
      !paymentId ||
      !razorpayOrderId ||
      !razorpayPaymentId ||
      !/^[a-f0-9]{64}$/i.test(razorpaySignature)
    ) {
      return NextResponse.json(
        { error: "Invalid payment verification details." },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        userId,
        razorpayOrderId,
      },
      include: {
        plan: true,
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    if (payment.plan.role !== premiumRole) {
      return NextResponse.json(
        { error: "Payment plan does not match your account role." },
        { status: 403 }
      );
    }

    // An already captured payment must never create another subscription.
    if (payment.status === "CAPTURED") {
      if (payment.razorpayPaymentId !== razorpayPaymentId) {
        return NextResponse.json(
          { error: "This payment has already been verified." },
          { status: 409 }
        );
      }

      const existingSubscription = payment.subscriptionId
        ? await prisma.subscription.findUnique({
            where: { id: payment.subscriptionId },
            select: {
              id: true,
              status: true,
              startsAt: true,
              endsAt: true,
            },
          })
        : null;

      return NextResponse.json({
        success: true,
        message: "Payment was already verified.",
        subscription: existingSubscription,
      });
    }

    if (payment.status === "FAILED" || payment.status === "REFUNDED") {
      return NextResponse.json(
        { error: "This payment cannot be verified." },
        { status: 409 }
      );
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) {
      throw new Error("RAZORPAY_KEY_SECRET is not configured.");
    }

    // Verify Razorpay Checkout signature.
    const expectedSignature = createHmac("sha256", keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpaySignature, "hex");

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    // Confirm payment directly with Razorpay.
    const razorpay = getRazorpayClient();

    const razorpayPayment = await razorpay.payments.fetch(
      razorpayPaymentId
    );

    if (
      razorpayPayment.order_id !== razorpayOrderId ||
      razorpayPayment.amount !== payment.amountPaise ||
      razorpayPayment.currency !== payment.currency
    ) {
      return NextResponse.json(
        { error: "Payment details do not match our order." },
        { status: 400 }
      );
    }

    if (razorpayPayment.status !== "captured") {
      return NextResponse.json(
        {
          error: "Payment has not been captured yet.",
          paymentStatus: razorpayPayment.status,
        },
        { status: 409 }
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(
      async (tx) => {
        const currentPayment = await tx.payment.findUnique({
          where: { id: payment.id },
        });

        if (!currentPayment) {
          throw new Error("PAYMENT_NOT_FOUND");
        }

        // Protect against simultaneous verification requests.
        if (currentPayment.status === "CAPTURED") {
          if (currentPayment.razorpayPaymentId !== razorpayPaymentId) {
            throw new Error("PAYMENT_ALREADY_VERIFIED");
          }

          const existingSubscription = currentPayment.subscriptionId
            ? await tx.subscription.findUnique({
                where: { id: currentPayment.subscriptionId },
                select: {
                  id: true,
                  status: true,
                  startsAt: true,
                  endsAt: true,
                },
              })
            : null;

          return {
            subscription: existingSubscription,
            alreadyVerified: true,
          };
        }

        if (
          currentPayment.razorpayOrderId !== razorpayOrderId ||
          currentPayment.userId !== userId ||
          currentPayment.status === "FAILED" ||
          currentPayment.status === "REFUNDED"
        ) {
          throw new Error("PAYMENT_NOT_ELIGIBLE");
        }

        // Find the latest active subscription for this same role.
        const activeSubscription = await tx.subscription.findFirst({
          where: {
            userId,
            status: "ACTIVE",
            startsAt: { lte: now },
            endsAt: { gt: now },
            plan: {
              role: premiumRole,
            },
          },
          orderBy: {
            endsAt: "desc",
          },
          select: {
            endsAt: true,
          },
        });

        // Start after existing Premium expiry when applicable.
        const startsAt =
          activeSubscription?.endsAt && activeSubscription.endsAt > now
            ? activeSubscription.endsAt
            : now;

        const endsAt = new Date(startsAt);
        endsAt.setDate(endsAt.getDate() + payment.plan.durationDays);

        const subscription = await tx.subscription.create({
          data: {
            userId,
            planId: payment.planId,
            status: "ACTIVE",
            source: "RAZORPAY",
            startsAt,
            endsAt,
          },
          select: {
            id: true,
            status: true,
            startsAt: true,
            endsAt: true,
          },
        });

        await tx.payment.update({
          where: {
            id: payment.id,
          },
          data: {
            status: "CAPTURED",
            razorpayPaymentId,
            razorpaySignature,
            verifiedAt: now,
            capturedAt: now,
            subscriptionId: subscription.id,
            failureReason: null,
          },
        });

        return {
          subscription,
          alreadyVerified: false,
        };
      },
      {
        isolationLevel: "Serializable",
      }
    );

    return NextResponse.json({
      success: true,
      message: result.alreadyVerified
        ? "Payment was already verified."
        : "Payment verified and Premium activated successfully.",
      subscription: result.subscription,
    });
  } catch (error) {
    console.error("Premium payment verification error:", error);

    if (error instanceof Error) {
      if (error.message === "PAYMENT_ALREADY_VERIFIED") {
        return NextResponse.json(
          { error: "This payment has already been verified." },
          { status: 409 }
        );
      }

      if (
        error.message === "PAYMENT_NOT_FOUND" ||
        error.message === "PAYMENT_NOT_ELIGIBLE"
      ) {
        return NextResponse.json(
          { error: "Payment is no longer eligible for verification." },
          { status: 409 }
        );
      }
    }

    return NextResponse.json(
      { error: "Unable to verify Premium payment." },
      { status: 500 }
    );
  }
}
