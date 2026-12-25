
import { NextResponse } from "next/server";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { token, newPassword, confirmPassword } = await req.json();

    if (
      typeof token !== "string" ||
      !token ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      return NextResponse.json(
        { message: "All fields are required." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8 || newPassword.length > 72) {
      return NextResponse.json(
        { message: "Password must be 8–72 characters long." },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { message: "Passwords do not match." },
        { status: 400 }
      );
    }

    const hashedToken = createHash("sha256")
      .update(token)
      .digest("hex");

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token: hashedToken },
    });

    if (
      !resetRecord ||
      resetRecord.used ||
      resetRecord.expiresAt <= new Date()
    ) {
      return NextResponse.json(
        { message: "Invalid or expired reset link. Please request a new one." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      // Mark this token and all other outstanding tokens as used.
      const updatedToken = await tx.passwordResetToken.updateMany({
        where: {
          id: resetRecord.id,
          used: false,
          expiresAt: { gt: new Date() },
        },
        data: { used: true },
      });

      if (updatedToken.count !== 1) {
        throw new Error("RESET_TOKEN_INVALID");
      }

      await tx.user.update({
        where: { id: resetRecord.userId },
        data: { password: hashedPassword },
      });

      await tx.passwordResetToken.updateMany({
        where: {
          userId: resetRecord.userId,
          used: false,
        },
        data: { used: true },
      });
    });

    return NextResponse.json({
      message: "Password reset successful. Please login with your new password.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "RESET_TOKEN_INVALID") {
      return NextResponse.json(
        { message: "Invalid or expired reset link. Please request a new one." },
        { status: 400 }
      );
    }

    console.error("Reset password error:", error);

    return NextResponse.json(
      { message: "Unable to reset password. Please try again." },
      { status: 500 }
    );
  }
}
