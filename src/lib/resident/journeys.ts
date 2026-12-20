import type { ZoneType } from "@prisma/client";

export type ResidentJourneyZone = {
  id: string;
  name: string;
  type: ZoneType;
};

export type ResidentFare = {
  originZoneId: string;
  destinationZoneId: string;
  amountMinor: number;
  currency: string;
};

export type JourneyDirection = "HOME_TO_GATE" | "GATE_TO_HOME";

export type ResidentDashboardData =
  | {
      status: "ready";
      estateName: string;
      displayName: string | null;
      houseNumber: string;
      homeZone: Pick<ResidentJourneyZone, "id" | "name">;
      eligibleZones: ResidentJourneyZone[];
      fares: ResidentFare[];
    }
  | {
      status: "profile-unavailable";
      estateName: string;
      displayName: string | null;
    };

export function filterEligibleJourneyZones(
  zones: readonly ResidentJourneyZone[],
): ResidentJourneyZone[] {
  return zones.filter((zone) => zone.type === "GATE" || zone.type === "MAIN_ROAD");
}

export function getFareForJourney(
  direction: JourneyDirection,
  homeZoneId: string,
  selectedZoneId: string,
  fares: readonly ResidentFare[],
): ResidentFare | null {
  const originZoneId =
    direction === "HOME_TO_GATE" ? homeZoneId : selectedZoneId;
  const destinationZoneId =
    direction === "HOME_TO_GATE" ? selectedZoneId : homeZoneId;

  return (
    fares.find(
      (fare) =>
        fare.originZoneId === originZoneId &&
        fare.destinationZoneId === destinationZoneId,
    ) ?? null
  );
}

export function formatFare(amountMinor: number, currency: string): string {
  const formatter = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "code",
  });
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amountMinor / 10 ** fractionDigits);
}
