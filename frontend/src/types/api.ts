export interface Station {
  id: string;
  capacityKw: number;
  lat: number;
  lon: number;
  createdAt: string;
}

export interface CreateStationPayload {
  stationId: string;
  capacityKw: number;
  location: { lat: number; lon: number };
}

export interface Metrics {
  totalEnergyKwh: number;
  sessionCount: number;
  avgSessionDurationMin: number;
  peakPowerKw: number;
}

export interface TopStation {
  stationId: string;
  capacityKw: number;
  location: { lat: number; lon: number };
  totalEnergyKwh: number;
  sessionCount: number;
}

export interface MetricsFilter {
  from?: string;
  to?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
