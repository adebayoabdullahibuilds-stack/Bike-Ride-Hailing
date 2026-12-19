import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MembershipRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isEstateRoleAllowed } from "@/lib/auth/permissions";

const SESSION_COOKIE = "estate_session";
const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 7;

const sessionPayloadSchema = z.object({
  sub: z.string().min(1),
  exp: z.number().int(),
});

type SessionPayload = z.infer<typeof sessionPayloadSchema>;

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload: SessionPayload = {
    sub: userId,
    exp: Math.floor(now / 1000) + SESSION_LIFETIME_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function readSessionToken(token: string, now = Date.now()): SessionPayload | null {
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) {
    return null;
  }

  const expectedSignature = Buffer.from(sign(encoded));
  const actualSignature = Buffer.from(suppliedSignature);
  if (
    expectedSignature.length !== actualSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null;
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }

  const parsed = sessionPayloadSchema.safeParse(decoded);
  if (!parsed.success || parsed.data.exp <= Math.floor(now / 1000)) {
    return null;
  }
  return parsed.data;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_LIFETIME_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = token ? readSessionToken(token) : null;
  if (!payload) {
    return null;
  }
  return prisma.user.findUnique({ where: { id: payload.sub } });
}

export async function requireEstatePageRole(
  estateSlug: string,
  allowedRole: MembershipRole,
) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }

  const membership = await prisma.estateMembership.findFirst({
    where: {
      userId: user.id,
      role: allowedRole,
      estate: { slug: estateSlug },
    },
    include: { estate: true },
  });
  if (!membership) {
    notFound();
  }
  return { user, membership };
}

export async function requireEstateRole(
  estateId: string,
  allowedRoles: MembershipRole[],
) {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required.");
  }

  const membership = await prisma.estateMembership.findUnique({
    where: { estateId_userId: { estateId, userId: user.id } },
  });
  if (!isEstateRoleAllowed(membership?.role ?? null, allowedRoles)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return { user, membership };
}
