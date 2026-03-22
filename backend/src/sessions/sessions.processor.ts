import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../common/prisma.service';
import { integratePower, durationMinutes } from './energy.util';
import { jobsProcessedTotal } from '../metrics/metrics.controller';

@Processor('sessions')
export class SessionsProcessor extends WorkerHost {
  private readonly logger = new Logger(SessionsProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<{ sessionId: string }>): Promise<any> {
    const { sessionId } = job.data;
    this.logger.log(`Processing session stop: ${sessionId}`);

    try {
      const session = await this.prisma.session.findUnique({
        where: { id: sessionId },
        include: { events: { orderBy: { timestamp: 'asc' } } },
      });

      if (!session || session.stoppedAt) {
        this.logger.warn(`Session ${sessionId} already stopped or not found`);
        return;
      }

      const stoppedAt = new Date();
      const eventsWithTs = session.events.map((e) => ({
        timestamp: new Date(e.timestamp),
        powerKw: e.powerKw,
      }));

      const totalEnergyKwh = integratePower(eventsWithTs);
      const durationMin = durationMinutes(session.startedAt, stoppedAt);
      const avgPowerKw =
        durationMin > 0
          ? Math.round((totalEnergyKwh / (durationMin / 60)) * 100) / 100
          : 0;
      const peakPowerKw = Math.max(...session.events.map((e) => e.powerKw));

      await this.prisma.session.update({
        where: { id: sessionId },
        data: { stoppedAt, totalEnergyKwh, durationMin, avgPowerKw, peakPowerKw },
      });

      jobsProcessedTotal.inc({ queue: 'sessions', status: 'success' });
      this.logger.log(`Session ${sessionId} stopped: ${totalEnergyKwh} kWh`);
    } catch (error) {
      jobsProcessedTotal.inc({ queue: 'sessions', status: 'failure' });
      this.logger.error(`Failed to process session ${sessionId}`, error);
      throw error;
    }
  }
}
