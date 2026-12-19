import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isOtpValid, otpPolicy } from "@/lib/auth/otp";
import { setSessionCookie } from "@/lib/auth/session";
import { verifyOtpSchema } from "@/lib/auth/validation";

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

  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const challenge = await prisma.otpChallenge.findUnique({
    where: { phone: parsed.data.phone },
  });
  if (
    !challenge ||
    challenge.expiresAt <= new Date() ||
    challenge.attempts >= otpPolicy.maxAttempts
  ) {
    return NextResponse.json({ error: "Code is invalid or expired." }, { status: 401 });
  }

  if (!isOtpValid(challenge, parsed.data.code)) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    return NextResponse.json({ error: "Code is invalid or expired." }, { status: 401 });
  }

  const user = await prisma.$transaction(async (transaction) => {
    await transaction.otpChallenge.delete({ where: { id: challenge.id } });
    return transaction.user.upsert({
      where: { phone: parsed.data.phone },
      create: { phone: parsed.data.phone },
      update: {},
    });
  });

  await setSessionCookie(user.id);
  return NextResponse.json({ user: { id: user.id, phone: user.phone } });
}
