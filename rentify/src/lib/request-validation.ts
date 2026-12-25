import { NextRequest } from "next/server";

/** Safely parse JSON request bodies without turning malformed input into a 500. */
export async function readJsonObject(
  request: NextRequest
): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}
