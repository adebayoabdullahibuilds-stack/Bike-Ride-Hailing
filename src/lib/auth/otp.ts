import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { OtpChallenge } from "@prisma/client";

const OTP_LIFETIME_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export interface OtpProvider {
  send(phone: string, code: string): Promise<void>;
}

export class ConsoleOtpProvider implements OtpProvider {
  async send(phone: string, code: string): Promise<void> {
    console.info(`[development OTP] ${phone}: ${code}`);
  }
}

export function getOtpProvider(): OtpProvider {
  if (process.env.NODE_ENV === "development") {
    return new ConsoleOtpProvider();
  }

  throw new Error("Configure an OTP provider before enabling OTP outside development.");
}

export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

function hashOtp(phone: string, code: string): Buffer {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("OTP_HASH_SECRET must contain at least 32 characters.");
  }

  return createHmac("sha256", secret).update(`${phone}:${code}`).digest();
}

export function createOtpHash(phone: string, code: string): string {
  return hashOtp(phone, code).toString("hex");
}

export function getOtpExpiry(now = new Date()): Date {
  return new Date(now.getTime() + OTP_LIFETIME_MS);
}

export function isOtpValid(
  challenge: Pick<OtpChallenge, "phone" | "codeHash" | "expiresAt" | "attempts">,
  code: string,
  now = new Date(),
): boolean {
  if (challenge.attempts >= MAX_OTP_ATTEMPTS || challenge.expiresAt <= now) {
    return false;
  }

  const expected = Buffer.from(challenge.codeHash, "hex");
  const supplied = hashOtp(challenge.phone, code);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export const otpPolicy = {
  maxAttempts: MAX_OTP_ATTEMPTS,
};
