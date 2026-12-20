import { RiderCoverageMode } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedRider } from "@/lib/rider/api-auth";
import {
  applyRiderAvailabilityAction,
  hasActiveRide,
  RiderAvailabilityError,
  type RiderAvailabilityAction,
} from "@/lib/rider/availability";
import { prisma } from "@/lib/db";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("GO_ON_DUTY") }).strict(),
  z.object({ action: z.literal("GO_OFF_DUTY") }).strict(),
  z
    .object({
      action: z.literal("SET_COVERAGE"),
      coverageMode: z.nativeEnum(RiderCoverageMode),
    })
    .strict(),
  z
    .object({
      action: z.literal("SET_ZONE"),
      currentZoneId: z.string().trim().min(1).nullable(),
    })
    .strict(),
]);

type RouteContext = { params: Promise<{ estateSlug: string }> };

function getValidationError(error: unknown): string {
  return error instanceof z.ZodError
    ? error.issues[0]?.message ?? "Invalid request."
    : "Invalid request.";
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { estateSlug } = await params;
  const context = await getAuthenticatedRider(estateSlug);
  if (!context.ok) {
    return context.response;
  }

  const [activeRide, zones] = await Promise.all([
    prisma.rideRequest.findFirst({
      where: {
        estateId: context.membership.estateId,
        riderId: context.rider.id,
        status: { in: ["ACCEPTED", "RIDER_ARRIVED", "IN_TRIP"] },
      },
      select: { id: true },
    }),
    prisma.zone.findMany({
      where: { estateId: context.membership.estateId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    estate: {
      name: context.membership.estate.name,
      slug: context.membership.estate.slug,
    },
    rider: {
      displayName: context.user.displayName,
      phone: context.user.phone,
      plateNumber: context.rider.plateNumber,
      status: context.rider.status,
      onDuty: context.rider.onDuty,
      availability: context.rider.availability,
      coverageMode: context.rider.coverageMode,
      currentZoneId: context.rider.currentZoneId,
      currentZoneName:
        context.rider.currentZone?.estateId === context.membership.estateId
          ? context.rider.currentZone.name
          : null,
      hasActiveRide: activeRide !== null,
    },
    zones,
  });
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { estateSlug } = await params;
  const context = await getAuthenticatedRider(estateSlug);
  if (!context.ok) {
    return context.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      );
    }
    throw error;
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: getValidationError(parsed.error) },
      { status: 400 },
    );
  }

  const action: RiderAvailabilityAction =
    parsed.data.action === "GO_ON_DUTY"
      ? { type: "GO_ON_DUTY" }
      : parsed.data.action === "GO_OFF_DUTY"
        ? { type: "GO_OFF_DUTY" }
        : parsed.data.action === "SET_COVERAGE"
          ? {
              type: "SET_COVERAGE",
              coverageMode: parsed.data.coverageMode,
            }
          : {
              type: "SET_ZONE",
              currentZoneId: parsed.data.currentZoneId,
            };

  try {
    const rider = await applyRiderAvailabilityAction({
      estateId: context.membership.estateId,
      riderId: context.rider.id,
      action,
    });
    const activeRide = await prisma.rideRequest.findFirst({
      where: {
        estateId: context.membership.estateId,
        riderId: context.rider.id,
        status: { in: ["ACCEPTED", "RIDER_ARRIVED", "IN_TRIP"] },
      },
      select: { id: true },
    });

    return NextResponse.json({
      rider: {
        status: rider.status,
        onDuty: rider.onDuty,
        availability: rider.availability,
        coverageMode: rider.coverageMode,
        currentZoneId: rider.currentZoneId,
        currentZoneName:
          rider.currentZone?.estateId === context.membership.estateId
            ? rider.currentZone.name
            : null,
        hasActiveRide: activeRide !== null,
      },
    });
  } catch (error) {
    if (error instanceof RiderAvailabilityError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    throw error;
  }
}
