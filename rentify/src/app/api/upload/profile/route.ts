
import { NextRequest, NextResponse } from "next/server";
import cloudinary from "@/lib/cloudinary";
import { authenticateRequest } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["OWNER", "TENANT"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const formData = await req.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a profile photo." },
        { status: 400 }
      );
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const extension = file.name.split(".").pop()?.toLowerCase();
    const allowedExtensions = new Set(["jpg", "jpeg", "png", "webp"]);

    if (!allowedTypes.includes(file.type) || !extension || !allowedExtensions.has(extension)) {
      return NextResponse.json(
        { error: "Only JPG, PNG and WEBP images are allowed." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Image must be smaller than 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadedImage = await new Promise<{
      url: string;
      publicId: string;
    }>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: `rentify/profiles/${auth.user.id}`,
            resource_type: "image",
            timeout: 120000,
          },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Image upload failed."));
              return;
            }

            resolve({
              url: result.secure_url,
              publicId: result.public_id,
            });
          }
        )
        .end(buffer);
    });

    return NextResponse.json(
      {
        message: "Profile photo uploaded successfully.",
        image: uploadedImage,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Profile photo upload error:", error);

    return NextResponse.json(
      { error: "Profile photo upload failed. Please try again." },
      { status: 500 }
    );
  }
}
