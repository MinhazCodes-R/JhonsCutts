import crypto from "node:crypto";

const SIG_LEN = 22; // first 22 chars of a base64url-encoded SHA256 = 132 bits

function secret(): string {
  const s = process.env.MANAGE_TOKEN_SECRET;
  if (!s) throw new Error("MANAGE_TOKEN_SECRET not set");
  return s;
}

function sign(bookingId: string): string {
  return crypto
    .createHmac("sha256", secret())
    .update(bookingId)
    .digest("base64url")
    .slice(0, SIG_LEN);
}

export function signToken(bookingId: string): string {
  return `${bookingId}.${sign(bookingId)}`;
}

export function verifyToken(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx < 0) return null;
  const id = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(id);
  if (sig.length !== expected.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  } catch {
    return null;
  }
  return id;
}
