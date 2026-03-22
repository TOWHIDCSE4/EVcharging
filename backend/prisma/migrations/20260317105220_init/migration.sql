-- CreateTable
CREATE TABLE "Station" (
    "id" TEXT NOT NULL,
    "capacityKw" DOUBLE PRECISION NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "stoppedAt" TIMESTAMP(3),
    "totalEnergyKwh" DOUBLE PRECISION,
    "durationMin" DOUBLE PRECISION,
    "avgPowerKw" DOUBLE PRECISION,
    "peakPowerKw" DOUBLE PRECISION,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelemetryEvent" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "batteryPct" DOUBLE PRECISION NOT NULL,
    "powerKw" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "TelemetryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Station_createdAt_idx" ON "Station"("createdAt");

-- CreateIndex
CREATE INDEX "Session_stationId_stoppedAt_idx" ON "Session"("stationId", "stoppedAt");

-- CreateIndex
CREATE INDEX "Session_stationId_startedAt_idx" ON "Session"("stationId", "startedAt");

-- CreateIndex
CREATE INDEX "Session_stoppedAt_idx" ON "Session"("stoppedAt");

-- CreateIndex
CREATE INDEX "Session_vehicleId_idx" ON "Session"("vehicleId");

-- CreateIndex
CREATE INDEX "Session_totalEnergyKwh_idx" ON "Session"("totalEnergyKwh");

-- CreateIndex
CREATE INDEX "TelemetryEvent_sessionId_timestamp_idx" ON "TelemetryEvent"("sessionId", "timestamp");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "Station"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelemetryEvent" ADD CONSTRAINT "TelemetryEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
