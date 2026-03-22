import { ApiProperty } from '@nestjs/swagger';
import {
  IsString, IsNotEmpty, IsDateString, IsNumber, Min, Max,
} from 'class-validator';

export class CreateSessionDto {
  @ApiProperty({ example: 's-123' })
  @IsString() @IsNotEmpty()
  sessionId: string;

  @ApiProperty({ example: 'st-1' })
  @IsString() @IsNotEmpty()
  stationId: string;

  @ApiProperty({ example: 'v-9' })
  @IsString() @IsNotEmpty()
  vehicleId: string;

  @ApiProperty({ example: '2025-09-01T09:00:00Z' })
  @IsDateString()
  startedAt: string;
}

export class TelemetryEventDto {
  @ApiProperty({ example: '2025-09-01T09:05:00Z' })
  @IsDateString()
  timestamp: string;

  @ApiProperty({ example: 17.5, minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0) @Max(100)
  batteryPct: number;

  @ApiProperty({ example: 7.2, minimum: 0 })
  @IsNumber()
  @Min(0)
  powerKw: number;
}
