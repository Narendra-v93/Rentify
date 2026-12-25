import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "This endpoint is currently unavailable." },
    { status: 404 }
  );
}