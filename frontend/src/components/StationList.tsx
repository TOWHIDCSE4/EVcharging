'use client';
import { useEffect, useRef } from 'react';
import { Zap, MapPin, Loader2, AlertCircle, ChevronRight } from 'lucide-react';
import { useStations } from '@/hooks/useApi';
import type { Station } from '@/types/api';

interface Props {
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function StationList({ selectedId, onSelect }: Props) {
  const {
    data,
    isLoading,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useStations();

  const observerTarget = useRef<HTMLDivElement>(null);

  // Infinite scroll with Intersection Observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted py-8 justify-center">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm font-mono">Loading stations…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-start gap-2 text-accent-red py-4 px-3 bg-surface-2 rounded border border-accent-red/20">
        <AlertCircle size={16} className="mt-0.5 shrink-0" />
        <span className="text-sm font-mono">{(error as Error).message}</span>
      </div>
    );
  }

  // Flatten all pages into single array
  const stations = data?.pages.flatMap((page) => page.data) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const loaded = stations.length;

  if (!stations.length) {
    return (
      <p className="text-sm font-mono text-muted text-center py-8">
        No stations yet. Create one below.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-mono text-muted">
          {loaded} of {total} station{total !== 1 ? 's' : ''}
        </span>
      </div>
      <div className="max-h-[400px] overflow-y-auto pr-1 space-y-1 scrollbar-thin">
        {stations.map((station: Station) => (
          <StationRow
            key={station.id}
            station={station}
            isSelected={station.id === selectedId}
            onSelect={onSelect}
          />
        ))}
        
        {/* Infinite scroll trigger */}
        <div ref={observerTarget} className="h-4" />
        
        {/* Loading more indicator */}
        {isFetchingNextPage && (
          <div className="flex items-center justify-center gap-2 py-3 text-muted">
            <Loader2 size={12} className="animate-spin" />
            <span className="text-xs font-mono">Loading more…</span>
          </div>
        )}
      </div>
    </div>
  );
}

function StationRow({
  station,
  isSelected,
  onSelect,
}: {
  station: Station;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <li>
      <button
        onClick={() => onSelect(station.id)}
        className={`
          w-full flex items-center gap-3 px-3 py-3 rounded border transition-all duration-150 text-left group
          ${isSelected
            ? 'bg-accent-green/10 border-accent-green/50 text-white'
            : 'bg-surface-2 border-border hover:border-surface-4 text-muted hover:text-white'
          }
        `}
      >
        <div
          className={`p-1.5 rounded ${isSelected ? 'bg-accent-green/20 text-accent-green' : 'bg-surface-3 text-muted group-hover:text-accent-green'}`}
        >
          <Zap size={14} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-semibold truncate">{station.id}</span>
            <span className={`tag ${isSelected ? 'border-accent-green/30 text-accent-green' : ''}`}>
              {station.capacityKw} kW
            </span>
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <MapPin size={10} className="text-muted shrink-0" />
            <span className="text-xs font-mono text-muted truncate">
              {station.lat.toFixed(4)}, {station.lon.toFixed(4)}
            </span>
          </div>
        </div>
        <ChevronRight size={14} className={`shrink-0 transition-transform ${isSelected ? 'text-accent-green rotate-90' : 'text-surface-4'}`} />
      </button>
    </li>
  );
}
