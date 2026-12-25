
import { NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { message: "Email is required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Do not reveal whether an account exists.
    if (!user) {
      return NextResponse.json({
        message: "If an account exists, a password reset link will be sent.",
      });
    }

    const rawToken = randomBytes(32).toString("hex");
    const hashedToken = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        used: false,
      },
      data: {
        used: true,
      },
    });

    await prisma.passwordResetToken.create({
      data: {
        token: hashedToken,
        userId: user.id,
        expiresAt,
      },
    });

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;

    if (!apiKey || !fromEmail) {
      throw new Error("Resend environment variables are missing");
    }

    const resend = new Resend(apiKey);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL;

    if (!appUrl) {
      throw new Error("NEXT_PUBLIC_APP_URL is missing");
    }

    const resetLink = `${appUrl}/reset-password?token=${rawToken}`;

    const { error } = await resend.emails.send({
      from: fromEmail,
      to: normalizedEmail,
      subject: "Reset Your Rentify Password",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 24px;">
          <h2 style="color: #2563eb;">Rentify Password Reset</h2>
          <p>Hello ${user.name.replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[char]!)},</p>
          <p>We received a request to reset your Rentify account password.</p>
          <p>
            <a href="${resetLink}"
              style="display: inline-block; background: #2563eb; color: white; padding: 12px 22px; text-decoration: none; border-radius: 8px;">
              Reset Password
            </a>
          </p>
          <p>This link expires in 30 minutes and can only be used once.</p>
          <p>If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend email error:", error);

      await prisma.passwordResetToken.updateMany({
        where: { token: hashedToken },
        data: { used: true },
      });

      throw new Error("Unable to send reset email");
    }

    return NextResponse.json({
      message: "If an account exists, a password reset link will be sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      { message: "Unable to process password reset request" },
      { status: 500 }
    );
  }
}
