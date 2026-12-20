import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MembershipRole, ZoneType } from "@prisma/client";
import { cookies } from "next/headers";
import { prisma } from "../src/lib/db";
import { getRoleForSegment, isEstateRoleAllowed } from "../src/lib/auth/permissions";
import { createSessionToken, requireEstatePageRole } from "../src/lib/auth/session";
import { getResidentDashboardData } from "../src/lib/resident/dashboard-data";
import {
  filterEligibleJourneyZones,
  formatFare,
  getFareForJourney,
  type ResidentFare,
  type ResidentJourneyZone,
} from "../src/lib/resident/journeys";

vi.mock("../src/lib/db", () => ({
  prisma: {
    residentProfile: { findUnique: vi.fn() },
    zone: { findMany: vi.fn() },
    fare: { findMany: vi.fn() },
    user: { findUnique: vi.fn() },
    estateMembership: { findFirst: vi.fn() },
  },
}));

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("notFound");
  }),
}));

const profile = {
  houseNumber: "A-01",
  homeZone: {
    id: "zone-acacia",
    name: "Acacia Street",
    type: ZoneType.STREET,
    estateId: "estate-1",
  },
};

const zones: ResidentJourneyZone[] = [
  { id: "gate-main", name: "Main Gate", type: ZoneType.GATE },
  { id: "road-ring", name: "Ring Road", type: ZoneType.MAIN_ROAD },
];

const fares: ResidentFare[] = [
  {
    originZoneId: "zone-acacia",
    destinationZoneId: "gate-main",
    amountMinor: 200000,
    currency: "NGN",
  },
  {
    originZoneId: "gate-main",
    destinationZoneId: "zone-acacia",
    amountMinor: 200000,
    currency: "NGN",
  },
];

const originalSessionSecret = process.env.SESSION_SECRET;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  if (originalSessionSecret === undefined) {
    delete process.env.SESSION_SECRET;
  } else {
    process.env.SESSION_SECRET = originalSessionSecret;
  }
});

describe("resident route authorization", () => {
  it("maps resident separately and does not allow rider membership on the resident route", () => {
    expect(getRoleForSegment("resident")).toBe(MembershipRole.RESIDENT);
    expect(getRoleForSegment("rider")).toBe(MembershipRole.RIDER);
    expect(getRoleForSegment("unknown")).toBeNull();
    expect(getRoleForSegment("toString")).toBeNull();
    expect(isEstateRoleAllowed(MembershipRole.RESIDENT, [MembershipRole.RESIDENT])).toBe(true);
    expect(isEstateRoleAllowed(MembershipRole.RIDER, [MembershipRole.RESIDENT])).toBe(false);
  });

  it("requires a resident membership for the estate-scoped resident page", async () => {
    process.env.SESSION_SECRET = "test-session-secret-with-more-than-thirty-two-characters";
    const token = createSessionToken("user-1");
    vi.mocked(cookies).mockResolvedValue({
      get: () => ({ value: token }),
    } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "user-1" } as never);
    vi.mocked(prisma.estateMembership.findFirst).mockResolvedValue(null);

    await expect(
      requireEstatePageRole("sample-estate", MembershipRole.RESIDENT),
    ).rejects.toThrow("notFound");
    expect(prisma.estateMembership.findFirst).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        role: MembershipRole.RESIDENT,
        estate: { slug: "sample-estate" },
      },
      include: { estate: true },
    });
  });
});

describe("resident dashboard data", () => {
  it("retrieves only the authenticated resident's estate-scoped home and fares", async () => {
    vi.mocked(prisma.residentProfile.findUnique).mockResolvedValue(profile as never);
    vi.mocked(prisma.zone.findMany).mockResolvedValue(zones as never);
    vi.mocked(prisma.fare.findMany).mockResolvedValue(fares as never);

    const data = await getResidentDashboardData({
      userId: "user-1",
      estateId: "estate-1",
      estateName: "Sample Estate",
      displayName: "Resident One",
    });

    expect(prisma.residentProfile.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1" } }),
    );
    expect(data).toMatchObject({
      status: "ready",
      houseNumber: "A-01",
      homeZone: { id: "zone-acacia", name: "Acacia Street" },
      estateName: "Sample Estate",
    });
    expect(prisma.zone.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          estateId: "estate-1",
          type: { in: [ZoneType.GATE, ZoneType.MAIN_ROAD] },
        },
      }),
    );
    expect(prisma.fare.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ estateId: "estate-1", isActive: true }),
      }),
    );
  });

  it("does not use a profile whose home zone belongs to another estate", async () => {
    vi.mocked(prisma.residentProfile.findUnique).mockResolvedValue({
      ...profile,
      homeZone: { ...profile.homeZone, estateId: "different-estate" },
    } as never);

    const data = await getResidentDashboardData({
      userId: "user-1",
      estateId: "estate-1",
      estateName: "Sample Estate",
      displayName: "Resident One",
    });

    expect(data.status).toBe("profile-unavailable");
    expect(prisma.zone.findMany).not.toHaveBeenCalled();
  });

  it("returns an explicit unavailable state when no resident profile exists", async () => {
    vi.mocked(prisma.residentProfile.findUnique).mockResolvedValue(null);

    const data = await getResidentDashboardData({
      userId: "user-1",
      estateId: "estate-1",
      estateName: "Sample Estate",
      displayName: "Resident One",
    });

    expect(data.status).toBe("profile-unavailable");
    expect(prisma.zone.findMany).not.toHaveBeenCalled();
  });

  it("returns an empty-zone state without querying fares when no eligible zones exist", async () => {
    vi.mocked(prisma.residentProfile.findUnique).mockResolvedValue(profile as never);
    vi.mocked(prisma.zone.findMany).mockResolvedValue([]);

    const data = await getResidentDashboardData({
      userId: "user-1",
      estateId: "estate-1",
      estateName: "Sample Estate",
      displayName: null,
    });

    expect(data).toMatchObject({ status: "ready", eligibleZones: [], fares: [] });
    expect(prisma.fare.findMany).not.toHaveBeenCalled();
  });
});

describe("resident journey choices", () => {
  it("keeps only gate and main-road zones eligible as journey endpoints", () => {
    expect(
      filterEligibleJourneyZones([
        ...zones,
        { id: "street-palm", name: "Palm Street", type: ZoneType.STREET },
      ]),
    ).toEqual(zones);
  });

  it("matches the fare in the selected journey direction and returns no invented fare", () => {
    expect(getFareForJourney("HOME_TO_GATE", "zone-acacia", "gate-main", fares)).toEqual(
      fares[0],
    );
    expect(getFareForJourney("GATE_TO_HOME", "zone-acacia", "gate-main", fares)).toEqual(
      fares[1],
    );
    expect(getFareForJourney("HOME_TO_GATE", "zone-acacia", "road-ring", fares)).toBeNull();
  });

  it("formats a configured minor-unit fare with its currency", () => {
    expect(formatFare(200000, "NGN")).toContain("2,000.00");
    expect(formatFare(200000, "NGN")).toContain("NGN");
  });
});
