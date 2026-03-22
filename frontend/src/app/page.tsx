'use client';
import { useState } from 'react';
import { Zap, ExternalLink } from 'lucide-react';
import { StationList } from '@/components/StationList';
import { CreateStationForm } from '@/components/CreateStationForm';
import { MetricsPanel } from '@/components/MetricsPanel';
import { TopStationsPanel } from '@/components/TopStationsPanel';

export default function Dashboard() {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  return (
    <div className="min-h-screen bg-surface-0 flex flex-col">
      {/* Top nav */}
      <header className="border-b border-border px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded bg-accent-green/10 text-accent-green">
            <Zap size={16} />
          </div>
          <span className="font-mono font-bold text-white tracking-tight">EV Charge</span>
          <span className="text-muted text-xs font-mono hidden sm:inline">/ station dashboard</span>
        </div>
        <a
          href={`${apiUrl}/api/docs`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-xs font-mono text-muted hover:text-accent-green transition-colors"
        >
          <ExternalLink size={11} />
          API Docs
        </a>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <aside className="w-80 shrink-0 border-r border-border flex flex-col">
          {/* Stations list - scrollable */}
          <div className="p-4 border-b border-border flex-shrink-0">
            <p className="label mb-3">Charging stations</p>
            <StationList selectedId={selectedId} onSelect={setSelectedId} />
          </div>

          {/* Scrollable section for form + leaderboard */}
          <div className="flex-1 overflow-y-auto">
            {/* Create form */}
            <div className="p-4 border-b border-border">
              <CreateStationForm />
            </div>

            {/* Top stations */}
            <div className="p-4">
              <TopStationsPanel onSelect={setSelectedId} />
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">
          {selectedId ? (
            <MetricsPanel stationId={selectedId} />
          ) : (
            <EmptyState />
          )}
        </main>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 text-center animate-fade-in">
      <div className="p-4 rounded-full bg-surface-2 border border-border">
        <Zap size={28} className="text-muted" />
      </div>
      <div>
        <p className="font-mono font-semibold text-white">No station selected</p>
        <p className="text-sm font-mono text-muted mt-1">
          Select a station from the sidebar to view metrics.
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2 px-4 py-2 rounded bg-surface-2 border border-border">
        <span className="text-xs font-mono text-muted">
          Tip: click a station in the top stations list to jump directly to its metrics
        </span>
      </div>
    </div>
  );
}
