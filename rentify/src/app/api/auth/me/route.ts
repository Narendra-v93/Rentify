
import { connection, NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authenticateRequest } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-validation";

async function getActiveUser(userId: string, tokenRole?: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      image: true,
      isBlocked: true,
      blockReason: true,
    },
  });

  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      ),
    };
  }

  if (tokenRole && user.role !== tokenRole) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Account role has changed. Please login again." },
        { status: 403 }
      ),
    };
  }

  if (user.isBlocked) {
    return {
      user: null,
      response: NextResponse.json(
        {
          error:
            user.blockReason ||
            "Your account has been blocked by the administrator. Please contact support.",
          code: "ACCOUNT_BLOCKED",
        },
        { status: 403 }
      ),
    };
  }

  return { user, response: null };
}

export async function GET(req: NextRequest) {
  // Request-specific API handlers must opt out of prerendering.
  await connection();

  try {
    const auth = await authenticateRequest(req);

   if (!auth.success) {
  return NextResponse.json(
    {
      error: auth.message,
      code: auth.code,
    },
    { status: auth.status }
  );
}

    const result = await getActiveUser(auth.user.id, auth.user.role);

    if (result.response) return result.response;

    return NextResponse.json(
      { user: result.user },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/auth/me error:", error);

    return NextResponse.json(
      { error: "Unable to fetch profile. Check server terminal." },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  }
}

export async function PUT(req: NextRequest) {
  await connection();

  try {
    const auth = await authenticateRequest(req);

   if (!auth.success) {
  return NextResponse.json(
    {
      error: auth.message,
      code: auth.code,
    },
    { status: auth.status }
  );
}

    const activeUser = await getActiveUser(
      auth.user.id,
      auth.user.role
    );

    if (activeUser.response) return activeUser.response;

    const body = await readJsonObject(req);

    if (!body) {
      return NextResponse.json(
        { error: "A valid JSON object is required." },
        { status: 400 }
      );
    }

    const allowedFields = new Set([
      "name", "phone", "image", "currentPassword",
      "newPassword", "confirmPassword",
    ]);
    const unsupportedField = Object.keys(body).find(
      (key) => !allowedFields.has(key)
    );

    if (unsupportedField) {
      return NextResponse.json(
        { error: `Unsupported profile field: ${unsupportedField}.` },
        { status: 400 }
      );
    }

    const data: {
      name?: string;
      phone?: string | null;
      image?: string | null;
      password?: string;
    } = {};

    if (body.name !== undefined) {
      const name =
        typeof body.name === "string" ? body.name.trim() : "";

      if (name.length < 2 || name.length > 60) {
        return NextResponse.json(
          { error: "Name must be between 2 and 60 characters." },
          { status: 400 }
        );
      }

      data.name = name;
    }

    if (body.phone !== undefined) {
      const phone =
        typeof body.phone === "string" ? body.phone.trim() : "";

      if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) {
        return NextResponse.json(
          { error: "Please enter a valid phone number." },
          { status: 400 }
        );
      }

      data.phone = phone || null;
    }

    if (body.image !== undefined) {
      if (
        body.image !== null &&
        (
          typeof body.image !== "string" ||
          !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(
            body.image
          )
        )
      ) {
        return NextResponse.json(
          { error: "Please provide a valid Cloudinary image URL." },
          { status: 400 }
        );
      }

      data.image = body.image;
    }

    const changingPassword =
      body.currentPassword !== undefined ||
      body.newPassword !== undefined ||
      body.confirmPassword !== undefined;

    if (changingPassword) {
      const currentPassword = body.currentPassword;
      const newPassword = body.newPassword;
      const confirmPassword = body.confirmPassword;

      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        typeof confirmPassword !== "string" ||
        !currentPassword ||
        !newPassword ||
        !confirmPassword
      ) {
        return NextResponse.json(
          { error: "Please fill all password fields." },
          { status: 400 }
        );
      }

      const settings = await prisma.adminSettings.findFirst({
        select: { minPasswordLength: true },
      });

      const minPasswordLength = settings?.minPasswordLength ?? 8;

      if (
        newPassword.length < minPasswordLength ||
        newPassword.length > 72
      ) {
        return NextResponse.json(
          {
            error: `New password must be between ${minPasswordLength} and 72 characters.`,
          },
          { status: 400 }
        );
      }

      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "New password and confirm password do not match." },
          { status: 400 }
        );
      }

      if (currentPassword === newPassword) {
        return NextResponse.json(
          { error: "New password must be different from current password." },
          { status: 400 }
        );
      }

      const existingUser = await prisma.user.findUnique({
        where: { id: auth.user.id },
        select: { id: true, password: true },
      });

      if (!existingUser) {
        return NextResponse.json(
          { error: "User not found." },
          { status: 404 }
        );
      }

      const passwordMatches = await bcrypt.compare(
        currentPassword,
        existingUser.password
      );

      if (!passwordMatches) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }

      data.password = await bcrypt.hash(newPassword, 12);
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No profile details provided." },
        { status: 400 }
      );
    }

    const user = await prisma.user.update({
      where: { id: auth.user.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        image: true,
      },
    });

    return NextResponse.json({
      message: changingPassword
        ? "Profile and password updated successfully."
        : "Profile updated successfully.",
      user,
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    console.error("PUT /api/auth/me error:", error);

    return NextResponse.json(
      { error: "Unable to update profile. Check server terminal." },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  }
}
