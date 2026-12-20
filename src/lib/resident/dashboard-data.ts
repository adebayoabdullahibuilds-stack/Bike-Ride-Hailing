import { ZoneType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  filterEligibleJourneyZones,
  type ResidentDashboardData,
} from "@/lib/resident/journeys";

export async function getResidentDashboardData({
  userId,
  estateId,
  estateName,
  displayName,
}: {
  userId: string;
  estateId: string;
  estateName: string;
  displayName: string | null;
}): Promise<ResidentDashboardData> {
  const profile = await prisma.residentProfile.findUnique({
    where: { userId },
    select: {
      houseNumber: true,
      homeZone: {
        select: { id: true, name: true, type: true, estateId: true },
      },
    },
  });

  if (
    !profile ||
    profile.homeZone.estateId !== estateId ||
    profile.homeZone.type !== ZoneType.STREET
  ) {
    return { status: "profile-unavailable", estateName, displayName };
  }

  const zoneRecords = await prisma.zone.findMany({
    where: {
      estateId,
      type: { in: [ZoneType.GATE, ZoneType.MAIN_ROAD] },
    },
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  });
  const eligibleZones = filterEligibleJourneyZones(zoneRecords);
  const eligibleZoneIds = eligibleZones.map((zone) => zone.id);
  const fares =
    eligibleZoneIds.length === 0
      ? []
      : await prisma.fare.findMany({
          where: {
            estateId,
            isActive: true,
            OR: [
              {
                originZoneId: profile.homeZone.id,
                destinationZoneId: { in: eligibleZoneIds },
              },
              {
                originZoneId: { in: eligibleZoneIds },
                destinationZoneId: profile.homeZone.id,
              },
            ],
          },
          select: {
            originZoneId: true,
            destinationZoneId: true,
            amountMinor: true,
            currency: true,
          },
        });

  return {
    status: "ready",
    estateName,
    displayName,
    houseNumber: profile.houseNumber,
    homeZone: { id: profile.homeZone.id, name: profile.homeZone.name },
    eligibleZones,
    fares,
  };
}
