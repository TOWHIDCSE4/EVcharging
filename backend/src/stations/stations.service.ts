import { Injectable, ConflictException, NotFoundException, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { PrismaService } from '../common/prisma.service';
import { CreateStationDto } from './stations.dto';

@Injectable()
export class StationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cache: Cache,
  ) {}

  async create(dto: CreateStationDto) {
    const exists = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (exists) throw new ConflictException(`Station ${dto.stationId} already exists`);

    const station = await this.prisma.station.create({
      data: {
        id: dto.stationId,
        capacityKw: dto.capacityKw,
        lat: dto.location.lat,
        lon: dto.location.lon,
      },
    });

    // Invalidate list cache when a new station is created
    await this.cache.del('stations:list');
    return station;
  }

  async findAll(page = 1, limit = 50) {
    const cacheKey = `stations:list:${page}:${limit}`;
    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.station.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.station.count(),
    ]);

    const result = { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    await this.cache.set(cacheKey, result);
    return result;
  }

  async findOne(stationId: string) {
    const station = await this.prisma.station.findUnique({ where: { id: stationId } });
    if (!station) throw new NotFoundException(`Station ${stationId} not found`);
    return station;
  }

  async getMetrics(stationId: string, from?: string, to?: string) {
    await this.findOne(stationId);

    const cacheKey = `metrics:${stationId}:${from ?? ''}:${to ?? ''}`;
    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;

    const where: any = {
      stationId,
      stoppedAt: { not: null },
    };

    if (from || to) {
      where.startedAt = {};
      if (from) where.startedAt.gte = new Date(from);
      if (to) where.startedAt.lte = new Date(to);
    }

    // Use DB-level aggregation instead of loading all rows into memory
    const agg = await this.prisma.session.aggregate({
      where,
      _sum: { totalEnergyKwh: true, durationMin: true },
      _max: { peakPowerKw: true },
      _count: true,
    });

    const sessionCount = agg._count;
    const totalEnergyKwh = Math.round((agg._sum.totalEnergyKwh ?? 0) * 100) / 100;
    const avgSessionDurationMin = sessionCount > 0
      ? Math.round(((agg._sum.durationMin ?? 0) / sessionCount) * 10) / 10
      : 0;
    const peakPowerKw = agg._max.peakPowerKw ?? 0;

    const result = { totalEnergyKwh, sessionCount, avgSessionDurationMin, peakPowerKw };

    await this.cache.set(cacheKey, result);
    return result;
  }

  async getTopStations(limit: number) {
    const cacheKey = `top-stations:${limit}`;
    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;

    // Use groupBy for DB-level aggregation instead of loading all sessions
    const aggregated = await this.prisma.session.groupBy({
      by: ['stationId'],
      where: { stoppedAt: { not: null } },
      _sum: { totalEnergyKwh: true },
      _count: true,
      orderBy: { _sum: { totalEnergyKwh: 'desc' } },
      take: limit,
    });

    const stationIds = aggregated.map((a) => a.stationId);
    const stations = await this.prisma.station.findMany({
      where: { id: { in: stationIds } },
    });
    const stationMap = new Map(stations.map((s) => [s.id, s]));

    const ranked = aggregated.map((a) => {
      const st = stationMap.get(a.stationId)!;
      return {
        stationId: a.stationId,
        capacityKw: st.capacityKw,
        location: { lat: st.lat, lon: st.lon },
        totalEnergyKwh: Math.round((a._sum.totalEnergyKwh ?? 0) * 100) / 100,
        sessionCount: a._count,
      };
    });

    await this.cache.set(cacheKey, ranked);
    return ranked;
  }
}
