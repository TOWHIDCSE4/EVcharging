import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CreateStationPayload, MetricsFilter } from '@/types/api';

export const KEYS = {
  stations: ['stations'] as const,
  metrics: (id: string, f?: MetricsFilter) => ['metrics', id, f] as const,
  topStations: (limit: number) => ['top-stations', limit] as const,
};

const STATIONS_PAGE_SIZE = 20;

export function useStations() {
  return useInfiniteQuery({
    queryKey: KEYS.stations,
    queryFn: ({ pageParam = 1 }) => api.stations.list(pageParam, STATIONS_PAGE_SIZE),
    getNextPageParam: (lastPage) => {
      if (lastPage.page < lastPage.totalPages) {
        return lastPage.page + 1;
      }
      return undefined;
    },
    initialPageParam: 1,
    staleTime: 30_000,
  });
}

export function useCreateStation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStationPayload) => api.stations.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.stations }),
  });
}

export function useMetrics(stationId: string | null, filter?: MetricsFilter) {
  return useQuery({
    queryKey: KEYS.metrics(stationId ?? '', filter),
    queryFn: () => api.stations.metrics(stationId!, filter),
    enabled: !!stationId,
    staleTime: 60_000, // mirrors backend TTL cache
  });
}

export function useTopStations(limit = 5) {
  return useQuery({
    queryKey: KEYS.topStations(limit),
    queryFn: () => api.topStations(limit),
    staleTime: 60_000,
  });
}
