import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export async function getAuthenticatedRider(estateSlug: string) {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  const membership = await prisma.estateMembership.findFirst({
    where: {
      userId: user.id,
      role: MembershipRole.RIDER,
      estate: { slug: estateSlug },
    },
    include: { estate: true },
  });
  if (!membership) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Rider access is not available for this estate." },
        { status: 403 },
      ),
    };
  }

  const rider = await prisma.riderProfile.findUnique({
    where: {
      estateId_userId: {
        estateId: membership.estateId,
        userId: user.id,
      },
    },
    include: {
      currentZone: {
        select: { id: true, name: true, estateId: true },
      },
    },
  });
  if (!rider) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "No rider profile is configured for this estate." },
        { status: 404 },
      ),
    };
  }

  return { ok: true as const, user, membership, rider };
}
