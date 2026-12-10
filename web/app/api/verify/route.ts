import { NextResponse } from "next/server";
import { lookupConsentRecord } from "@/lib/contract";
import { sha256Bytes32 } from "@/lib/hash";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const image = formData.get("image");

    if (!(image instanceof File)) {
      return NextResponse.json(
        { error: "Missing multipart form field 'image'." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await image.arrayBuffer());
    const hash = sha256Bytes32(buffer);
    const record = await lookupConsentRecord(hash);

    return NextResponse.json({
      hash,
      registered: record.registered,
      owner: record.owner,
      timestamp: record.timestamp,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to verify image against ConsentRegistry.";
    const status = message.includes("CONTRACT_ADDRESS") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
