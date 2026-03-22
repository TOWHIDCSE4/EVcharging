import {
  Controller, Get, Post, Body, Param, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiResponse } from '@nestjs/swagger';
import { StationsService } from './stations.service';
import { CreateStationDto } from './stations.dto';

@ApiTags('stations')
@Controller()
export class StationsController {
  constructor(private readonly stationsService: StationsService) {}

  @Post('stations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a charging station' })
  @ApiResponse({ status: 201, description: 'Station created' })
  @ApiResponse({ status: 409, description: 'Station ID already exists' })
  create(@Body() dto: CreateStationDto) {
    return this.stationsService.create(dto);
  }

  @Get('stations')
  @ApiOperation({ summary: 'List all charging stations (paginated)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  findAll(@Query('page') page = '1', @Query('limit') limit = '50') {
    return this.stationsService.findAll(parseInt(page, 10), parseInt(limit, 10));
  }

  @Get('stations/:stationId/metrics')
  @ApiOperation({ summary: 'Get aggregated metrics for a station' })
  @ApiParam({ name: 'stationId', example: 'st-1' })
  @ApiQuery({ name: 'from', required: false, example: '2025-09-01T00:00:00Z' })
  @ApiQuery({ name: 'to', required: false, example: '2025-09-30T23:59:59Z' })
  getMetrics(
    @Param('stationId') stationId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.stationsService.getMetrics(stationId, from, to);
  }

  @Get('top-stations')
  @ApiOperation({ summary: 'Get top N stations by total energy delivered' })
  @ApiQuery({ name: 'limit', required: false, example: 3 })
  getTopStations(@Query('limit') limit = '5') {
    return this.stationsService.getTopStations(parseInt(limit, 10));
  }
}
