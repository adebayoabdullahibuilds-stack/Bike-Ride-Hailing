import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const estateData = {
  name: "Sample Estate",
  slug: "sample-estate",
};

const zoneData = [
  { name: "Acacia Street", type: "STREET" },
  { name: "Palm Street", type: "STREET" },
  { name: "Market Street", type: "STREET" },
  { name: "Main Gate", type: "GATE" },
  { name: "North Gate", type: "GATE" },
  { name: "South Gate", type: "GATE" },
  { name: "Estate Avenue", type: "MAIN_ROAD" },
  { name: "Ring Road", type: "MAIN_ROAD" },
  { name: "Community Road", type: "MAIN_ROAD" },
];

const accountData = [
  { phone: "+2348000000001", displayName: "Sample Admin", role: "ADMIN" },
  { phone: "+2348000000002", displayName: "Sample Marshal", role: "MARSHAL" },
  { phone: "+2348000000003", displayName: "Rider One", role: "RIDER", plateNumber: "EST-001" },
  { phone: "+2348000000004", displayName: "Rider Two", role: "RIDER", plateNumber: "EST-002" },
  { phone: "+2348000000005", displayName: "Rider Three", role: "RIDER", plateNumber: "EST-003" },
  { phone: "+2348000000006", displayName: "Resident One", role: "RESIDENT", houseNumber: "A-01" },
  { phone: "+2348000000007", displayName: "Resident Two", role: "RESIDENT", houseNumber: "B-12" },
  { phone: "+2348000000008", displayName: "Resident Three", role: "RESIDENT", houseNumber: "C-08" },
];

const fareAmountByZoneTypes = {
  "STREET:GATE": 200000,
  "STREET:MAIN_ROAD": 250000,
  "GATE:STREET": 200000,
};

async function main() {
  const estate = await prisma.estate.upsert({
    where: { slug: estateData.slug },
    create: estateData,
    update: { name: estateData.name },
  });

  const zones = [];
  for (const zone of zoneData) {
    zones.push(await prisma.zone.upsert({
      where: { estateId_name: { estateId: estate.id, name: zone.name } },
      create: { ...zone, estateId: estate.id },
      update: { type: zone.type },
    }));
  }

  const zoneByName = new Map(zones.map((zone) => [zone.name, zone]));
  const allowedFarePairs = [
    ...zones
      .filter((zone) => zone.type === "STREET")
      .flatMap((origin) =>
        zones
          .filter((destination) => ["GATE", "MAIN_ROAD"].includes(destination.type))
          .map((destination) => [origin, destination]),
      ),
    ...zones
      .filter((zone) => zone.type === "GATE")
      .flatMap((origin) =>
        zones
          .filter((destination) => destination.type === "STREET")
          .map((destination) => [origin, destination]),
      ),
  ];

  for (const [origin, destination] of allowedFarePairs) {
    const amountMinor = fareAmountByZoneTypes[`${origin.type}:${destination.type}`];
    await prisma.fare.upsert({
      where: {
        estateId_originZoneId_destinationZoneId: {
          estateId: estate.id,
          originZoneId: origin.id,
          destinationZoneId: destination.id,
        },
      },
      create: {
        estateId: estate.id,
        originZoneId: origin.id,
        destinationZoneId: destination.id,
        amountMinor,
      },
      update: { amountMinor, isActive: true },
    });
  }

  let residentIndex = 0;
  for (const account of accountData) {
    const user = await prisma.user.upsert({
      where: { phone: account.phone },
      create: { phone: account.phone, displayName: account.displayName },
      update: { displayName: account.displayName },
    });

    await prisma.estateMembership.upsert({
      where: { estateId_userId: { estateId: estate.id, userId: user.id } },
      create: { estateId: estate.id, userId: user.id, role: account.role },
      update: { role: account.role },
    });

    if (account.role === "RIDER") {
      await prisma.riderProfile.upsert({
        where: { estateId_userId: { estateId: estate.id, userId: user.id } },
        create: {
          estateId: estate.id,
          userId: user.id,
          plateNumber: account.plateNumber,
          status: "ACTIVE",
        },
        update: { plateNumber: account.plateNumber, status: "ACTIVE" },
      });
    } else if (account.role === "RESIDENT") {
      const homeZone = zoneByName.get(zoneData[residentIndex].name);
      await prisma.residentProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          homeZoneId: homeZone.id,
          houseNumber: account.houseNumber,
        },
        update: {
          homeZoneId: homeZone.id,
          houseNumber: account.houseNumber,
        },
      });
      residentIndex += 1;
    }
  }
}

main()
  .catch((error) => {
    console.error("Database seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
