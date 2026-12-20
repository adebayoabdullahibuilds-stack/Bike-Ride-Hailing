import {
  RiderAvailability,
  RiderCoverageMode,
  RiderStatus,
} from "@prisma/client";

export type RiderEligibilityCandidate = {
  estateId: string;
  status: RiderStatus;
  onDuty: boolean;
  availability: RiderAvailability;
  coverageMode: RiderCoverageMode;
  currentZone: { id: string; estateId: string } | null;
};

export type RidePickup = {
  estateId: string;
  originZone: { id: string; estateId: string };
};

export function isRiderEligibleForRide(
  rider: RiderEligibilityCandidate,
  request: RidePickup,
): boolean {
  if (
    rider.status !== RiderStatus.ACTIVE ||
    !rider.onDuty ||
    rider.availability !== RiderAvailability.FREE ||
    !rider.currentZone ||
    rider.estateId !== request.estateId ||
    rider.currentZone.estateId !== rider.estateId ||
    request.originZone.estateId !== request.estateId
  ) {
    return false;
  }

  return (
    rider.coverageMode === RiderCoverageMode.ENTIRE_ESTATE ||
    (rider.coverageMode === RiderCoverageMode.ASSIGNED_ZONE &&
      request.originZone.id === rider.currentZone.id)
  );
}
