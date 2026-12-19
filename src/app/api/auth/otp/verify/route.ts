import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isOtpValid, otpPolicy } from "@/lib/auth/otp";
import { getRoleHomePath } from "@/lib/auth/permissions";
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

  const now = new Date();
  const challenge = await prisma.otpChallenge.findUnique({
    where: { phone: parsed.data.phone },
  });
  if (
    !challenge ||
    challenge.expiresAt <= now ||
    challenge.attempts >= otpPolicy.maxAttempts
  ) {
    return NextResponse.json({ error: "Code is invalid or expired." }, { status: 401 });
  }

  if (!isOtpValid(challenge, parsed.data.code, now)) {
    await prisma.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        codeHash: challenge.codeHash,
        expiresAt: { gt: now },
        attempts: { lt: otpPolicy.maxAttempts },
      },
      data: { attempts: { increment: 1 } },
    });
    return NextResponse.json({ error: "Code is invalid or expired." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { phone: parsed.data.phone },
    include: {
      memberships: {
        include: { estate: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!user || user.memberships.length === 0) {
    return NextResponse.json(
      { error: "This phone number is not registered for an estate." },
      { status: 403 },
    );
  }

  const consumedChallenge = await prisma.otpChallenge.deleteMany({
    where: {
      id: challenge.id,
      codeHash: challenge.codeHash,
      expiresAt: { gt: now },
      attempts: { lt: otpPolicy.maxAttempts },
    },
  });
  if (consumedChallenge.count !== 1) {
    return NextResponse.json({ error: "Code is invalid or expired." }, { status: 401 });
  }

  await setSessionCookie(user.id);
  const membership = user.memberships[0];
  return NextResponse.json({
    user: { id: user.id, phone: user.phone, displayName: user.displayName },
    homePath: getRoleHomePath(membership.estate.slug, membership.role),
  });
}
