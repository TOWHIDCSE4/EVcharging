'use client';
import { Trophy, Zap, Activity, Loader2, AlertCircle } from 'lucide-react';
import { useTopStations } from '@/hooks/useApi';

interface Props {
  onSelect: (id: string) => void;
}

const MEDALS = ['#f5c518', '#aaaaaa', '#cd7f32'];

export function TopStationsPanel({ onSelect }: Props) {
  const { data, isLoading, isError, error } = useTopStations(5);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Trophy size={14} className="text-accent-yellow" />
        <span className="label">Top stations by energy</span>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-muted py-4 justify-center">
          <Loader2 size={14} className="animate-spin" />
          <span className="text-xs font-mono">Loading…</span>
        </div>
      )}

      {isError && (
        <div className="flex items-center gap-2 text-accent-red text-xs font-mono p-2 bg-accent-red/10 rounded border border-accent-red/20">
          <AlertCircle size={12} />
          {(error as Error).message}
        </div>
      )}

      {data && (
        <ol className="space-y-1.5">
          {data.map((station, i) => (
            <li key={station.stationId}>
              <button
                onClick={() => onSelect(station.stationId)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded bg-surface-2 border border-border
                           hover:border-surface-4 hover:text-white transition-all text-left group"
              >
                <span
                  className="text-xs font-mono font-bold w-5 text-center shrink-0"
                  style={{ color: MEDALS[i] ?? '#444' }}
                >
                  #{i + 1}
                </span>
                <span className="font-mono text-sm text-white flex-1 truncate">{station.stationId}</span>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="flex items-center gap-1 text-xs font-mono text-accent-green">
                    <Zap size={10} />
                    {station.totalEnergyKwh.toFixed(1)} kWh
                  </span>
                  <span className="flex items-center gap-1 text-xs font-mono text-muted">
                    <Activity size={10} />
                    {station.sessionCount}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
