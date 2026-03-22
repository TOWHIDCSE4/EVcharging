import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Create stations
  const stations = [
    { id: 'st-1', capacityKw: 22, lat: 35.6812, lon: 139.7671 },
    { id: 'st-2', capacityKw: 50, lat: 35.6895, lon: 139.6917 },
    { id: 'st-3', capacityKw: 11, lat: 35.6586, lon: 139.7454 },
  ];

  for (const s of stations) {
    await prisma.station.upsert({
      where: { id: s.id },
      update: {},
      create: s,
    });
  }

  // 10 realistic sessions across stations
  const sessions = [
    {
      id: 's-001', stationId: 'st-1', vehicleId: 'v-1',
      startedAt: new Date('2025-09-01T08:00:00Z'),
      stoppedAt: new Date('2025-09-01T08:32:00Z'),
      totalEnergyKwh: 11.2, durationMin: 32, avgPowerKw: 21.0, peakPowerKw: 22.0,
    },
    {
      id: 's-002', stationId: 'st-1', vehicleId: 'v-2',
      startedAt: new Date('2025-09-01T10:15:00Z'),
      stoppedAt: new Date('2025-09-01T10:55:00Z'),
      totalEnergyKwh: 14.4, durationMin: 40, avgPowerKw: 21.6, peakPowerKw: 22.0,
    },
    {
      id: 's-003', stationId: 'st-2', vehicleId: 'v-3',
      startedAt: new Date('2025-09-01T09:00:00Z'),
      stoppedAt: new Date('2025-09-01T09:22:00Z'),
      totalEnergyKwh: 18.3, durationMin: 22, avgPowerKw: 49.9, peakPowerKw: 50.0,
    },
    {
      id: 's-004', stationId: 'st-2', vehicleId: 'v-4',
      startedAt: new Date('2025-09-01T11:30:00Z'),
      stoppedAt: new Date('2025-09-01T12:00:00Z'),
      totalEnergyKwh: 24.5, durationMin: 30, avgPowerKw: 49.0, peakPowerKw: 50.0,
    },
    {
      id: 's-005', stationId: 'st-3', vehicleId: 'v-5',
      startedAt: new Date('2025-09-01T07:45:00Z'),
      stoppedAt: new Date('2025-09-01T08:45:00Z'),
      totalEnergyKwh: 10.8, durationMin: 60, avgPowerKw: 10.8, peakPowerKw: 11.0,
    },
    {
      id: 's-006', stationId: 'st-1', vehicleId: 'v-6',
      startedAt: new Date('2025-09-02T13:00:00Z'),
      stoppedAt: new Date('2025-09-02T13:28:00Z'),
      totalEnergyKwh: 9.8, durationMin: 28, avgPowerKw: 21.0, peakPowerKw: 22.0,
    },
    {
      id: 's-007', stationId: 'st-2', vehicleId: 'v-7',
      startedAt: new Date('2025-09-02T14:00:00Z'),
      stoppedAt: new Date('2025-09-02T14:18:00Z'),
      totalEnergyKwh: 14.9, durationMin: 18, avgPowerKw: 49.7, peakPowerKw: 50.0,
    },
    {
      id: 's-008', stationId: 'st-3', vehicleId: 'v-8',
      startedAt: new Date('2025-09-02T16:00:00Z'),
      stoppedAt: new Date('2025-09-02T17:15:00Z'),
      totalEnergyKwh: 11.0, durationMin: 75, avgPowerKw: 8.8, peakPowerKw: 11.0,
    },
    {
      id: 's-009', stationId: 'st-1', vehicleId: 'v-9',
      startedAt: new Date('2025-09-03T09:05:00Z'),
      stoppedAt: new Date('2025-09-03T09:47:00Z'),
      totalEnergyKwh: 15.1, durationMin: 42, avgPowerKw: 21.6, peakPowerKw: 22.0,
    },
    {
      id: 's-010', stationId: 'st-2', vehicleId: 'v-10',
      startedAt: new Date('2025-09-03T11:00:00Z'),
      stoppedAt: new Date('2025-09-03T11:35:00Z'),
      totalEnergyKwh: 29.0, durationMin: 35, avgPowerKw: 49.7, peakPowerKw: 50.0,
    },
  ];

  for (const sess of sessions) {
    await prisma.session.upsert({
      where: { id: sess.id },
      update: {},
      create: sess,
    });
  }

  console.log('Seed complete: 3 stations, 10 sessions');
}

main().catch(console.error).finally(() => prisma.$disconnect());
