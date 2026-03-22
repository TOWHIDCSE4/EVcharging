import {
  Injectable, NotFoundException, ConflictException,
  BadRequestException, UnprocessableEntityException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { CreateSessionDto, TelemetryEventDto } from './sessions.dto';
import { integratePower, durationMinutes } from './energy.util';
import { sessionsCreatedTotal, telemetryEventsTotal } from '../metrics/metrics.controller';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('sessions') private readonly sessionsQueue: Queue,
  ) {}

  async create(dto: CreateSessionDto) {
    const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (!station) throw new NotFoundException(`Station ${dto.stationId} not found`);

    const exists = await this.prisma.session.findUnique({ where: { id: dto.sessionId } });
    if (exists) throw new ConflictException(`Session ${dto.sessionId} already exists`);

    // Check station doesn't have an active session (uses composite index)
    const active = await this.prisma.session.findFirst({
      where: { stationId: dto.stationId, stoppedAt: null },
    });
    if (active) {
      throw new ConflictException(`Station ${dto.stationId} already has an active session`);
    }

    const session = await this.prisma.session.create({
      data: {
        id: dto.sessionId,
        stationId: dto.stationId,
        vehicleId: dto.vehicleId,
        startedAt: new Date(dto.startedAt),
      },
    });

    sessionsCreatedTotal.inc();
    return session;
  }

  async appendEvent(sessionId: string, dto: TelemetryEventDto) {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException(`Session ${sessionId} not found`);
    if (session.stoppedAt) throw new BadRequestException(`Session ${sessionId} is already stopped`);

    const ts = new Date(dto.timestamp);
    if (ts < session.startedAt) {
      throw new UnprocessableEntityException(
        `Event timestamp ${dto.timestamp} is before session start ${session.startedAt.toISOString()}`,
      );
    }

    const event = await this.prisma.telemetryEvent.create({
      data: {
        sessionId,
        timestamp: ts,
        batteryPct: dto.batteryPct,
        powerKw: dto.powerKw,
      },
    });

    telemetryEventsTotal.inc();
    return event;
  }

  async stop(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { events: true },
    });
    if (!session) throw new NotFoundException(`Session ${sessionId} not found`);
    if (session.stoppedAt) throw new BadRequestException(`Session ${sessionId} already stopped`);
    if (session.events.length === 0) {
      throw new BadRequestException(`Session ${sessionId} has no telemetry events`);
    }

    const stoppedAt = new Date();
    const eventsWithTs = session.events.map((e) => ({
      timestamp: new Date(e.timestamp),
      powerKw: e.powerKw,
    }));

    const totalEnergyKwh = integratePower(eventsWithTs);
    const durationMin = durationMinutes(session.startedAt, stoppedAt);
    const avgPowerKw = durationMin > 0
      ? Math.round((totalEnergyKwh / (durationMin / 60)) * 100) / 100
      : 0;
    const peakPowerKw = Math.max(...session.events.map((e) => e.powerKw));

    await this.prisma.session.update({
      where: { id: sessionId },
      data: { stoppedAt, totalEnergyKwh, durationMin, avgPowerKw, peakPowerKw },
    });

    // Enqueue async cache-invalidation / analytics job
    await this.sessionsQueue.add('session-stopped', {
      sessionId,
      stationId: session.stationId,
    }, { removeOnComplete: 1000, removeOnFail: 5000 });

    return {
      sessionId,
      stationId: session.stationId,
      vehicleId: session.vehicleId,
      startedAt: session.startedAt,
      stoppedAt,
      summary: { totalEnergyKwh, durationMin, avgPowerKw, peakPowerKw },
    };
  }

  async findOne(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { events: { orderBy: { timestamp: 'asc' } } },
    });
    if (!session) throw new NotFoundException(`Session ${sessionId} not found`);
    return session;
  }
}
