import {
  Prisma,
  RiderCoverageMode,
  RiderStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";

const activeRideStatuses = ["ACCEPTED", "RIDER_ARRIVED", "IN_TRIP"] as const;

export type RiderAvailabilityAction =
  | { type: "GO_ON_DUTY" }
  | { type: "GO_OFF_DUTY" }
  | { type: "SET_COVERAGE"; coverageMode: RiderCoverageMode }
  | { type: "SET_ZONE"; currentZoneId: string | null };

export class RiderAvailabilityError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "RiderAvailabilityError";
  }
}

export async function hasActiveRide(
  tx: Prisma.TransactionClient,
  estateId: string,
  riderId: string,
): Promise<boolean> {
  const activeRide = await tx.rideRequest.findFirst({
    where: {
      estateId,
      riderId,
      status: { in: [...activeRideStatuses] },
    },
    select: { id: true },
  });
  return activeRide !== null;
}

export async function applyRiderAvailabilityAction({
  estateId,
  riderId,
  action,
}: {
  estateId: string;
  riderId: string;
  action: RiderAvailabilityAction;
}) {
  return prisma.$transaction(async (tx) => {
    const rider = await tx.riderProfile.findFirst({
      where: { id: riderId, estateId },
      include: {
        currentZone: {
          select: { id: true, name: true, estateId: true },
        },
      },
    });
    if (!rider) {
      throw new RiderAvailabilityError("Rider profile not found.", 404);
    }

    const hasTrip = await hasActiveRide(tx, estateId, riderId);

    if (action.type === "GO_OFF_DUTY") {
      return tx.riderProfile.update({
        where: { id: riderId },
        data: { onDuty: false, lastActiveAt: new Date() },
        include: {
          currentZone: {
            select: { id: true, name: true, estateId: true },
          },
        },
      });
    }

    if (action.type === "GO_ON_DUTY") {
      if (rider.status !== RiderStatus.ACTIVE) {
        throw new RiderAvailabilityError(
          "Only an active, approved rider can go on duty.",
          409,
        );
      }
      if (
        !rider.currentZone ||
        rider.currentZone.estateId !== rider.estateId
      ) {
        throw new RiderAvailabilityError(
          "Select a valid operating zone before going on duty.",
          409,
        );
      }
      if (hasTrip && !rider.onDuty) {
        throw new RiderAvailabilityError(
          "You cannot resume accepting assignments while an active trip is in progress.",
          409,
        );
      }
      return tx.riderProfile.update({
        where: { id: riderId },
        data: { onDuty: true, lastActiveAt: new Date() },
        include: {
          currentZone: {
            select: { id: true, name: true, estateId: true },
          },
        },
      });
    }

    if (rider.onDuty) {
      throw new RiderAvailabilityError(
        "Go off duty before changing your coverage or operating zone.",
        409,
      );
    }
    if (hasTrip) {
      throw new RiderAvailabilityError(
        "Coverage and operating zone cannot change during an active trip.",
        409,
      );
    }

    if (action.type === "SET_COVERAGE") {
      return tx.riderProfile.update({
        where: { id: riderId },
        data: { coverageMode: action.coverageMode },
        include: {
          currentZone: {
            select: { id: true, name: true, estateId: true },
          },
        },
      });
    }

    if (action.currentZoneId !== null) {
      const zone = await tx.zone.findFirst({
        where: { id: action.currentZoneId, estateId },
        select: { id: true },
      });
      if (!zone) {
        throw new RiderAvailabilityError(
          "The selected zone does not belong to this estate.",
          422,
        );
      }
    }

    return tx.riderProfile.update({
      where: { id: riderId },
      data: { currentZoneId: action.currentZoneId },
      include: {
        currentZone: {
          select: { id: true, name: true, estateId: true },
        },
      },
    });
  });
}
