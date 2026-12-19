import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createOtpHash,
  generateOtp,
  getOtpExpiry,
  getOtpProvider,
} from "@/lib/auth/otp";
import { requestOtpSchema } from "@/lib/auth/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }
    throw error;
  }

  const parsed = requestOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const provider = getOtpProvider();
  const code = generateOtp();
  await prisma.otpChallenge.upsert({
    where: { phone: parsed.data.phone },
    create: {
      phone: parsed.data.phone,
      codeHash: createOtpHash(parsed.data.phone, code),
      expiresAt: getOtpExpiry(),
    },
    update: {
      codeHash: createOtpHash(parsed.data.phone, code),
      expiresAt: getOtpExpiry(),
      attempts: 0,
      createdAt: new Date(),
    },
  });
  await provider.send(parsed.data.phone, code);

  return NextResponse.json({ message: "If the number can receive a code, one has been sent." });
}
