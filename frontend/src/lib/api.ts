import type { Station, CreateStationPayload, Metrics, TopStation, MetricsFilter, PaginatedResponse } from '@/types/api';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  stations: {
    list: (page = 1, limit = 50) =>
      req<PaginatedResponse<Station>>(`/stations?page=${page}&limit=${limit}`),
    create: (payload: CreateStationPayload) =>
      req<Station>('/stations', { method: 'POST', body: JSON.stringify(payload) }),
    metrics: (stationId: string, filter?: MetricsFilter) => {
      const params = new URLSearchParams();
      if (filter?.from) params.set('from', filter.from);
      if (filter?.to) params.set('to', filter.to);
      const qs = params.toString() ? `?${params}` : '';
      return req<Metrics>(`/stations/${stationId}/metrics${qs}`);
    },
  },
  topStations: (limit = 5) => req<TopStation[]>(`/top-stations?limit=${limit}`),
};
