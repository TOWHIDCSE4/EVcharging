import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { SessionsService } from './sessions.service';
import { PrismaService } from '../common/prisma.service';

// Mock Prometheus counters before importing the service
jest.mock('../metrics/metrics.controller', () => ({
  sessionsCreatedTotal: { inc: jest.fn() },
  telemetryEventsTotal: { inc: jest.fn() },
}));

const mockStation = { id: 'st-1', capacityKw: 22, lat: 35.68, lon: 139.76, createdAt: new Date() };

const mockSession = {
  id: 's-1',
  stationId: 'st-1',
  vehicleId: 'v-1',
  startedAt: new Date('2025-09-01T09:00:00Z'),
  stoppedAt: null,
  totalEnergyKwh: null,
  durationMin: null,
  avgPowerKw: null,
  peakPowerKw: null,
  events: [],
};

const mockPrisma = {
  station: { findUnique: jest.fn() },
  session: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  telemetryEvent: { create: jest.fn() },
};

const mockQueue = {
  add: jest.fn().mockResolvedValue({}),
};

describe('SessionsService', () => {
  let service: SessionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: getQueueToken('sessions'), useValue: mockQueue },
      ],
    }).compile();

    service = module.get<SessionsService>(SessionsService);
    jest.clearAllMocks();
  });

  // ── CREATE ──────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates a session successfully', async () => {
      mockPrisma.station.findUnique.mockResolvedValue(mockStation);
      mockPrisma.session.findUnique.mockResolvedValue(null);
      mockPrisma.session.findFirst.mockResolvedValue(null);
      mockPrisma.session.create.mockResolvedValue(mockSession);

      const result = await service.create({
        sessionId: 's-1',
        stationId: 'st-1',
        vehicleId: 'v-1',
        startedAt: '2025-09-01T09:00:00Z',
      });

      expect(result).toEqual(mockSession);
      expect(mockPrisma.session.create).toHaveBeenCalledTimes(1);
    });

    it('throws NotFoundException when station does not exist', async () => {
      mockPrisma.station.findUnique.mockResolvedValue(null);
      await expect(
        service.create({ sessionId: 's-1', stationId: 'st-999', vehicleId: 'v-1', startedAt: '2025-09-01T09:00:00Z' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when session ID already exists', async () => {
      mockPrisma.station.findUnique.mockResolvedValue(mockStation);
      mockPrisma.session.findUnique.mockResolvedValue(mockSession);
      await expect(
        service.create({ sessionId: 's-1', stationId: 'st-1', vehicleId: 'v-1', startedAt: '2025-09-01T09:00:00Z' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException when station has active session', async () => {
      mockPrisma.station.findUnique.mockResolvedValue(mockStation);
      mockPrisma.session.findUnique.mockResolvedValue(null);
      mockPrisma.session.findFirst.mockResolvedValue(mockSession);
      await expect(
        service.create({ sessionId: 's-2', stationId: 'st-1', vehicleId: 'v-2', startedAt: '2025-09-01T10:00:00Z' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ── APPEND EVENT ─────────────────────────────────────────────────────────────

  describe('appendEvent', () => {
    it('appends a valid event', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(mockSession);
      const mockEvent = { id: 1, sessionId: 's-1', timestamp: new Date('2025-09-01T09:05:00Z'), batteryPct: 20, powerKw: 7 };
      mockPrisma.telemetryEvent.create.mockResolvedValue(mockEvent);

      const result = await service.appendEvent('s-1', {
        timestamp: '2025-09-01T09:05:00Z',
        batteryPct: 20,
        powerKw: 7,
      });

      expect(result).toEqual(mockEvent);
    });

    it('throws NotFoundException for unknown session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);
      await expect(
        service.appendEvent('s-99', { timestamp: '2025-09-01T09:05:00Z', batteryPct: 20, powerKw: 7 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException for already-stopped session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({ ...mockSession, stoppedAt: new Date() });
      await expect(
        service.appendEvent('s-1', { timestamp: '2025-09-01T09:05:00Z', batteryPct: 20, powerKw: 7 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws UnprocessableEntityException for timestamp before session start', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(mockSession);
      await expect(
        service.appendEvent('s-1', { timestamp: '2025-09-01T08:00:00Z', batteryPct: 20, powerKw: 7 }),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });

  // ── STOP ─────────────────────────────────────────────────────────────────────

  describe('stop', () => {
    const sessionWithEvents = {
      ...mockSession,
      events: [
        { id: 1, sessionId: 's-1', timestamp: new Date('2025-09-01T09:00:00Z'), batteryPct: 15, powerKw: 7.2 },
        { id: 2, sessionId: 's-1', timestamp: new Date('2025-09-01T09:30:00Z'), batteryPct: 50, powerKw: 7.2 },
        { id: 3, sessionId: 's-1', timestamp: new Date('2025-09-01T10:00:00Z'), batteryPct: 80, powerKw: 7.2 },
      ],
    };

    it('stops session and returns correct energy (7.2kW * 1h = 7.2kWh)', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(sessionWithEvents);
      mockPrisma.session.update.mockResolvedValue({ ...sessionWithEvents, stoppedAt: new Date() });

      const result = await service.stop('s-1');

      expect(result.summary.totalEnergyKwh).toBe(7.2);
      expect(result.summary.peakPowerKw).toBe(7.2);
    });

    it('throws NotFoundException for unknown session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);
      await expect(service.stop('s-99')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException for already-stopped session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({ ...sessionWithEvents, stoppedAt: new Date() });
      await expect(service.stop('s-1')).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when no telemetry events exist', async () => {
      mockPrisma.session.findUnique.mockResolvedValue({ ...mockSession, events: [] });
      await expect(service.stop('s-1')).rejects.toThrow(BadRequestException);
    });
  });
});
