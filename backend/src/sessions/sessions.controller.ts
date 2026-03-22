import {
  Controller, Post, Body, Param, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SessionsService } from './sessions.service';
import { CreateSessionDto, TelemetryEventDto } from './sessions.dto';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Start a new charging session' })
  @ApiResponse({ status: 201, description: 'Session started' })
  @ApiResponse({ status: 404, description: 'Station not found' })
  @ApiResponse({ status: 409, description: 'Session ID exists or station busy' })
  create(@Body() dto: CreateSessionDto) {
    return this.sessionsService.create(dto);
  }

  @Post(':sessionId/events')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Append a telemetry event to a session' })
  @ApiParam({ name: 'sessionId', example: 's-123' })
  @ApiResponse({ status: 201, description: 'Event recorded' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  @ApiResponse({ status: 400, description: 'Session already stopped' })
  @ApiResponse({ status: 422, description: 'Timestamp outside session window' })
  appendEvent(
    @Param('sessionId') sessionId: string,
    @Body() dto: TelemetryEventDto,
  ) {
    return this.sessionsService.appendEvent(sessionId, dto);
  }

  @Post(':sessionId/stop')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop a session and return summary' })
  @ApiParam({ name: 'sessionId', example: 's-123' })
  @ApiResponse({ status: 200, description: 'Session stopped with summary' })
  @ApiResponse({ status: 400, description: 'Already stopped or no events' })
  stop(@Param('sessionId') sessionId: string) {
    return this.sessionsService.stop(sessionId);
  }
}
