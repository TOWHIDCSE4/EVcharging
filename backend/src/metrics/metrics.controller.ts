import { Controller, Get, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Response } from 'express';
import { register, collectDefaultMetrics, Counter, Histogram } from 'prom-client';

// Collect default Node.js metrics (CPU, memory, event loop, GC)
collectDefaultMetrics({ prefix: 'ev_charging_' });

// Custom metrics
export const httpRequestsTotal = new Counter({
  name: 'ev_charging_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

export const httpRequestDuration = new Histogram({
  name: 'ev_charging_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});

export const sessionsCreatedTotal = new Counter({
  name: 'ev_charging_sessions_created_total',
  help: 'Total charging sessions created',
});

export const telemetryEventsTotal = new Counter({
  name: 'ev_charging_telemetry_events_total',
  help: 'Total telemetry events ingested',
});

export const jobsProcessedTotal = new Counter({
  name: 'ev_charging_jobs_processed_total',
  help: 'Total async jobs processed by workers',
  labelNames: ['queue', 'status'],
});

@ApiTags('monitoring')
@Controller('metrics')
export class MetricsController {
  @Get()
  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Prometheus metrics endpoint' })
  async getMetrics(@Res() res: Response) {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  }
}
