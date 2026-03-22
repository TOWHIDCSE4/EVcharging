import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as compression from 'compression';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { httpRequestsTotal, httpRequestDuration } from './metrics/metrics.controller';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  // ── Security headers ────────────────────────────────────────────────
  app.use(helmet());

  // ── Gzip compression (reduces bandwidth ~70%) ───────────────────────
  app.use(compression());

  // ── Prometheus request tracking middleware ───────────────────────────
  app.use((req: any, res: any, next: any) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
      const route = req.route?.path ?? req.path;
      httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
      httpRequestDuration.observe({ method: req.method, route, status_code: res.statusCode }, durationSec);
    });
    next();
  });

  app.enableCors({ origin: '*' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('EV Charging API')
    .setDescription('REST API for managing EV charging stations and sessions')
    .setVersion('2.0')
    .addTag('stations')
    .addTag('sessions')
    .addTag('health')
    .addTag('monitoring')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  logger.log(`API running on http://localhost:${port}`);
  logger.log(`Swagger docs at http://localhost:${port}/api/docs`);
  logger.log(`Prometheus metrics at http://localhost:${port}/metrics`);
  logger.log(`Health check at http://localhost:${port}/health`);
}
bootstrap();
