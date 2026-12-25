
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import cloudinary from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req, ["OWNER"]);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.message, code: auth.code },
        { status: auth.status }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("images");

    if (files.length === 0 || files.some((file) => !(file instanceof File))) {
      return NextResponse.json(
        { error: "Please select at least one image." },
        { status: 400 }
      );
    }

    if (files.length > 5) {
      return NextResponse.json(
        { error: "Maximum 5 images allowed." },
        { status: 400 }
      );
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    for (const file of files as File[]) {
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: "Only JPG, PNG and WEBP images are allowed." },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Each image must be smaller than 5 MB." },
          { status: 400 }
        );
      }
    }

    const uploadedImages = await Promise.all(
      (files as File[]).map(async (file) => {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        return new Promise<{ url: string; publicId: string }>(
          (resolve, reject) => {
            cloudinary.uploader
              .upload_stream(
                {
                  folder: "rentify/properties",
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
          }
        );
      })
    );

    return NextResponse.json({
      message: "Images uploaded successfully.",
      images: uploadedImages,
    });
  } catch (error) {
    console.error("Image upload error:", error);

    return NextResponse.json(
      { error: "Image upload failed. Please try again." },
      { status: 500 }
    );
  }
}
