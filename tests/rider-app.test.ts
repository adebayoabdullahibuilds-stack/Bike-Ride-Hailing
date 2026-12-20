import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MembershipRole,
  RiderAvailability,
  RiderCoverageMode,
  RiderStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/db";
import { GET, PATCH } from "../src/app/api/[estateSlug]/rider/availability/route";
import {
  isRiderEligibleForRide,
  type RiderEligibilityCandidate,
  type RidePickup,
} from "../src/lib/rider/eligibility";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../src/lib/db", () => ({
  prisma: {
    estateMembership: { findFirst: vi.fn() },
    riderProfile: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    rideRequest: { findFirst: vi.fn() },
    zone: { findMany: vi.fn(), findFirst: vi.fn() },
    $transaction: mocks.transaction,
  },
}));

vi.mock("../src/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

const user = {
  id: "user-1",
  phone: "+2348000000003",
  displayName: "Rider One",
};

const membership = {
  estateId: "estate-1",
  userId: user.id,
  role: MembershipRole.RIDER,
  estate: { id: "estate-1", slug: "sample-estate", name: "Sample Estate" },
};

const profile = {
  id: "rider-1",
  estateId: "estate-1",
  userId: user.id,
  plateNumber: "EST-001",
  status: RiderStatus.ACTIVE,
  onDuty: false,
  availability: RiderAvailability.FREE,
  coverageMode: RiderCoverageMode.ASSIGNED_ZONE,
  currentZoneId: "zone-1",
  currentZone: { id: "zone-1", name: "Palm Street", estateId: "estate-1" },
};

let profileForUpdate = profile;

const params = { params: Promise.resolve({ estateSlug: "sample-estate" }) };

function patch(body: unknown) {
  return PATCH(
    new Request("http://localhost/api/sample-estate/rider/availability", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    params,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  profileForUpdate = profile;
  mocks.getCurrentUser.mockResolvedValue(user);
  vi.mocked(prisma.estateMembership.findFirst).mockResolvedValue(membership as never);
  vi.mocked(prisma.riderProfile.findUnique).mockResolvedValue(profile as never);
  vi.mocked(prisma.riderProfile.findFirst).mockResolvedValue(profile as never);
  vi.mocked(prisma.riderProfile.update).mockImplementation(async (args) => ({
    ...profileForUpdate,
    ...args.data,
    currentZone:
      args.data.currentZoneId === null
        ? null
        : profileForUpdate.currentZone,
  }) as never);
  vi.mocked(prisma.rideRequest.findFirst).mockResolvedValue(null);
  vi.mocked(prisma.zone.findMany).mockResolvedValue([
    { id: "zone-1", name: "Palm Street" },
  ] as never);
  vi.mocked(prisma.zone.findFirst).mockResolvedValue({ id: "zone-1" } as never);
  mocks.transaction.mockImplementation(
    (operation: (tx: typeof prisma) => Promise<unknown>) => operation(prisma),
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("rider availability API authorization", () => {
  it("denies resident members access to rider endpoints", async () => {
    vi.mocked(prisma.estateMembership.findFirst).mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/sample-estate/rider/availability"),
      params,
    );

    expect(response.status).toBe(403);
    expect(prisma.riderProfile.findUnique).not.toHaveBeenCalled();
  });

  it("does not allow a rider to operate in an estate without rider membership", async () => {
    vi.mocked(prisma.estateMembership.findFirst).mockResolvedValue(null);

    const response = await patch({ action: "GO_ON_DUTY" });

    expect(response.status).toBe(403);
    expect(prisma.riderProfile.update).not.toHaveBeenCalled();
  });
});

describe("rider availability transitions", () => {
  it.each([RiderStatus.PENDING, RiderStatus.SUSPENDED])(
    "prevents a %s rider from going on duty",
    async (status) => {
      vi.mocked(prisma.riderProfile.findFirst).mockResolvedValue({
        ...profile,
        status,
      } as never);

      const response = await patch({ action: "GO_ON_DUTY" });

      expect(response.status).toBe(409);
      expect(prisma.riderProfile.update).not.toHaveBeenCalled();
    },
  );

  it("allows an active rider to go on duty without changing availability", async () => {
    const response = await patch({ action: "GO_ON_DUTY" });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(prisma.riderProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "rider-1" },
        data: expect.objectContaining({ onDuty: true }),
      }),
    );
    expect(body.rider).toMatchObject({
      onDuty: true,
      availability: RiderAvailability.FREE,
    });
  });

  it("goes off duty during an active trip without freeing or cancelling it", async () => {
    profileForUpdate = {
      ...profile,
      onDuty: true,
      availability: RiderAvailability.BUSY,
    };
    vi.mocked(prisma.riderProfile.findFirst).mockResolvedValue({
      ...profile,
      onDuty: true,
      availability: RiderAvailability.BUSY,
    } as never);
    vi.mocked(prisma.rideRequest.findFirst).mockResolvedValue({ id: "ride-1" } as never);

    const response = await patch({ action: "GO_OFF_DUTY" });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(prisma.riderProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ onDuty: false }),
      }),
    );
    expect(prisma.riderProfile.update.mock.calls[0][0].data).not.toHaveProperty(
      "availability",
    );
    expect(body.rider).toMatchObject({
      onDuty: false,
      availability: RiderAvailability.BUSY,
      hasActiveRide: true,
    });
  });

  it("rejects coverage changes while on duty and accepts them while offline", async () => {
    vi.mocked(prisma.riderProfile.findFirst).mockResolvedValue({
      ...profile,
      onDuty: true,
    } as never);
    const rejected = await patch({
      action: "SET_COVERAGE",
      coverageMode: RiderCoverageMode.ENTIRE_ESTATE,
    });
    expect(rejected.status).toBe(409);

    vi.mocked(prisma.riderProfile.findFirst).mockResolvedValue(profile as never);
    const accepted = await patch({
      action: "SET_COVERAGE",
      coverageMode: RiderCoverageMode.ENTIRE_ESTATE,
    });

    expect(accepted.status).toBe(200);
    expect(prisma.riderProfile.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { coverageMode: RiderCoverageMode.ENTIRE_ESTATE },
      }),
    );
  });

  it("rejects a selected zone outside the rider's estate", async () => {
    vi.mocked(prisma.zone.findFirst).mockResolvedValue(null);

    const response = await patch({
      action: "SET_ZONE",
      currentZoneId: "foreign-zone",
    });
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.error).toContain("does not belong to this estate");
    expect(prisma.riderProfile.update).not.toHaveBeenCalled();
  });
});

describe("dispatch eligibility", () => {
  const rider: RiderEligibilityCandidate = {
    estateId: "estate-1",
    status: RiderStatus.ACTIVE,
    onDuty: true,
    availability: RiderAvailability.FREE,
    coverageMode: RiderCoverageMode.ASSIGNED_ZONE,
    currentZone: { id: "zone-1", estateId: "estate-1" },
  };
  const pickup: RidePickup = {
    estateId: "estate-1",
    originZone: { id: "zone-1", estateId: "estate-1" },
  };

  it("matches the request origin for assigned-zone coverage", () => {
    expect(isRiderEligibleForRide(rider, pickup)).toBe(true);
    expect(
      isRiderEligibleForRide(rider, {
        ...pickup,
        originZone: { id: "zone-2", estateId: "estate-1" },
      }),
    ).toBe(false);
  });

  it("allows any same-estate pickup for estate-wide coverage", () => {
    expect(
      isRiderEligibleForRide(
        { ...rider, coverageMode: RiderCoverageMode.ENTIRE_ESTATE },
        { ...pickup, originZone: { id: "zone-2", estateId: "estate-1" } },
      ),
    ).toBe(true);
  });

  it("rejects cross-estate requests and riders who are busy or off duty", () => {
    expect(
      isRiderEligibleForRide(rider, {
        ...pickup,
        estateId: "estate-2",
        originZone: { id: "zone-1", estateId: "estate-2" },
      }),
    ).toBe(false);
    expect(
      isRiderEligibleForRide(
        { ...rider, availability: RiderAvailability.BUSY },
        pickup,
      ),
    ).toBe(false);
    expect(isRiderEligibleForRide({ ...rider, onDuty: false }, pickup)).toBe(false);
  });
});
