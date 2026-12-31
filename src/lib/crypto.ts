import { createHash, randomBytes } from "node:crypto";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** URL-safe random token. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** A stylist's personal MCP key, shown once and stored only as a hash. */
export function newMcpKey(): string {
  return "wr_" + randomToken(24);
}
