import { NextResponse } from "next/server";
import { encodeRegisterCalldata } from "@/lib/contract";
import { isValidBytes32Hex } from "@/lib/hash";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { hash?: unknown };
    const hash = body?.hash;

    if (!isValidBytes32Hex(hash)) {
      return NextResponse.json(
        { error: "Invalid SHA-256 hash. Expected 0x followed by 64 hex chars." },
        { status: 400 }
      );
    }

    const normalizedHash = hash.trim().toLowerCase();
    const { chainIdHex, to, data } = encodeRegisterCalldata(normalizedHash);

    return NextResponse.json({
      hash: normalizedHash,
      chainId: chainIdHex,
      tx: { to, data },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to build consent registration transaction.";
    const status = message.includes("CONTRACT_ADDRESS") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
