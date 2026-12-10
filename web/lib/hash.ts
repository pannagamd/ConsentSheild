import { createHash } from "crypto";

export function sha256Bytes32(data: Buffer | Uint8Array): string {
  const digest = createHash("sha256").update(data).digest("hex");
  return `0x${digest}`;
}

export function isValidBytes32Hex(value: unknown): value is string {
  return typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value.trim());
}
