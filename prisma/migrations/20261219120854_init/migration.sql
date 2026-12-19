-- CreateTable
CREATE TABLE "Estate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL,
    "displayName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "EstateMembership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EstateMembership_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EstateMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OtpChallenge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Gate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Gate_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Zone" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Zone_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Street" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Street_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Street_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Fare" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "gateId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Fare_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Fare_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Fare_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RiderProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plateNumber" TEXT NOT NULL,
    "photoUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "isOnDuty" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RiderProfile_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RiderProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GateQueueEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "gateId" TEXT NOT NULL,
    "riderProfileId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "checkedInAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GateQueueEntry_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GateQueueEntry_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GateQueueEntry_riderProfileId_fkey" FOREIGN KEY ("riderProfileId") REFERENCES "RiderProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Ride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "residentUserId" TEXT NOT NULL,
    "riderProfileId" TEXT,
    "gateId" TEXT,
    "zoneId" TEXT NOT NULL,
    "streetId" TEXT,
    "direction" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "quotedFareMinor" INTEGER NOT NULL,
    "paymentMethod" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Ride_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Ride_residentUserId_fkey" FOREIGN KEY ("residentUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Ride_riderProfileId_fkey" FOREIGN KEY ("riderProfileId") REFERENCES "RiderProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Ride_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Ride_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Ride_streetId_fkey" FOREIGN KEY ("streetId") REFERENCES "Street" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DomainEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "estateId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DomainEvent_estateId_fkey" FOREIGN KEY ("estateId") REFERENCES "Estate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DomainEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Estate_slug_key" ON "Estate"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "EstateMembership_estateId_role_idx" ON "EstateMembership"("estateId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "EstateMembership_estateId_userId_key" ON "EstateMembership"("estateId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "OtpChallenge_phone_key" ON "OtpChallenge"("phone");

-- CreateIndex
CREATE INDEX "OtpChallenge_expiresAt_idx" ON "OtpChallenge"("expiresAt");

-- CreateIndex
CREATE INDEX "Gate_estateId_idx" ON "Gate"("estateId");

-- CreateIndex
CREATE UNIQUE INDEX "Gate_estateId_name_key" ON "Gate"("estateId", "name");

-- CreateIndex
CREATE INDEX "Zone_estateId_idx" ON "Zone"("estateId");

-- CreateIndex
CREATE UNIQUE INDEX "Zone_estateId_name_key" ON "Zone"("estateId", "name");

-- CreateIndex
CREATE INDEX "Street_estateId_zoneId_idx" ON "Street"("estateId", "zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "Street_estateId_name_key" ON "Street"("estateId", "name");

-- CreateIndex
CREATE INDEX "Fare_estateId_isActive_idx" ON "Fare"("estateId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Fare_estateId_gateId_zoneId_key" ON "Fare"("estateId", "gateId", "zoneId");

-- CreateIndex
CREATE INDEX "RiderProfile_estateId_verificationStatus_isOnDuty_idx" ON "RiderProfile"("estateId", "verificationStatus", "isOnDuty");

-- CreateIndex
CREATE UNIQUE INDEX "RiderProfile_estateId_userId_key" ON "RiderProfile"("estateId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "RiderProfile_estateId_plateNumber_key" ON "RiderProfile"("estateId", "plateNumber");

-- CreateIndex
CREATE INDEX "GateQueueEntry_estateId_gateId_position_idx" ON "GateQueueEntry"("estateId", "gateId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "GateQueueEntry_estateId_gateId_position_key" ON "GateQueueEntry"("estateId", "gateId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "GateQueueEntry_estateId_riderProfileId_key" ON "GateQueueEntry"("estateId", "riderProfileId");

-- CreateIndex
CREATE INDEX "Ride_estateId_status_createdAt_idx" ON "Ride"("estateId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Ride_estateId_residentUserId_idx" ON "Ride"("estateId", "residentUserId");

-- CreateIndex
CREATE INDEX "Ride_estateId_riderProfileId_idx" ON "Ride"("estateId", "riderProfileId");

-- CreateIndex
CREATE INDEX "DomainEvent_estateId_aggregateType_aggregateId_createdAt_idx" ON "DomainEvent"("estateId", "aggregateType", "aggregateId", "createdAt");

-- CreateIndex
CREATE INDEX "DomainEvent_estateId_eventType_createdAt_idx" ON "DomainEvent"("estateId", "eventType", "createdAt");
