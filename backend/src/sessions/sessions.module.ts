import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { SessionsProcessor } from './sessions.processor';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'sessions' }),
  ],
  controllers: [SessionsController],
  providers: [SessionsService, SessionsProcessor],
})
export class SessionsModule {}
