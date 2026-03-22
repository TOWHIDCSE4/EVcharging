'use client';
import { useState } from 'react';
import { Loader2, AlertCircle, Zap, Clock, Activity, TrendingUp, Filter } from 'lucide-react';
import { useMetrics } from '@/hooks/useApi';
import { MetricsChart } from './MetricsChart';
import type { MetricsFilter } from '@/types/api';

interface Props {
  stationId: string;
}

function StatCard({ label, value, unit, icon: Icon, color }: {
  label: string;
  value: number;
  unit: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="card p-4 space-y-2 animate-slide-up">
      <div className="flex items-center justify-between">
        <span className="label">{label}</span>
        <Icon size={14} style={{ color }} />
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="stat-value">{value.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
        <span className="text-xs font-mono text-muted">{unit}</span>
      </div>
    </div>
  );
}

export function MetricsPanel({ stationId }: Props) {
  const [showFilter, setShowFilter] = useState(false);
  const [filter, setFilter] = useState<MetricsFilter>({});
  const [draft, setDraft] = useState({ from: '', to: '' });

  const { data: metrics, isLoading, isError, error } = useMetrics(stationId, filter);

  const applyFilter = () => {
    setFilter({
      from: draft.from ? new Date(draft.from).toISOString() : undefined,
      to: draft.to ? new Date(draft.to).toISOString() : undefined,
    });
    setShowFilter(false);
  };

  const clearFilter = () => {
    setDraft({ from: '', to: '' });
    setFilter({});
    setShowFilter(false);
  };

  const hasFilter = filter.from || filter.to;

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <p className="label">Selected station</p>
          <h2 className="font-mono font-bold text-xl text-accent-green mt-0.5">{stationId}</h2>
        </div>
        <button
          onClick={() => setShowFilter((v) => !v)}
          className={`btn-ghost flex items-center gap-1.5 text-xs ${hasFilter ? 'border-accent-yellow text-accent-yellow' : ''}`}
        >
          <Filter size={12} />
          {hasFilter ? 'Filtered' : 'Filter'}
        </button>
      </div>

      {/* Date filter */}
      {showFilter && (
        <div className="card p-4 space-y-3 animate-fade-in">
          <span className="label">Date range</span>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label block mb-1">From</label>
              <input type="datetime-local" className="input" value={draft.from} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} />
            </div>
            <div>
              <label className="label block mb-1">To</label>
              <input type="datetime-local" className="input" value={draft.to} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={applyFilter} className="btn-primary text-xs px-3 py-1.5">Apply</button>
            <button onClick={clearFilter} className="btn-ghost text-xs px-3 py-1.5">Clear</button>
          </div>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center gap-2 text-muted py-12 justify-center">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm font-mono">Fetching metrics…</span>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="flex items-start gap-2 text-accent-red p-3 bg-accent-red/10 rounded border border-accent-red/20">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span className="text-sm font-mono">{(error as Error).message}</span>
        </div>
      )}

      {/* Stats grid */}
      {metrics && !isLoading && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Total energy" value={metrics.totalEnergyKwh} unit="kWh" icon={Zap} color="#00ff87" />
            <StatCard label="Sessions" value={metrics.sessionCount} unit="total" icon={Activity} color="#4fa3e0" />
            <StatCard label="Avg duration" value={metrics.avgSessionDurationMin} unit="min" icon={Clock} color="#f5c518" />
            <StatCard label="Peak power" value={metrics.peakPowerKw} unit="kW" icon={TrendingUp} color="#ff4444" />
          </div>

          {/* Chart */}
          <div className="card p-4">
            <MetricsChart metrics={metrics} stationId={stationId} />
          </div>
        </>
      )}
    </div>
  );
}
