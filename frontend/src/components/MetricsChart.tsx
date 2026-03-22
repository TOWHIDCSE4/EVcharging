'use client';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import type { Metrics } from '@/types/api';

interface Props {
  metrics: Metrics;
  stationId: string;
}

const ACCENT = '#00ff87';
const YELLOW = '#f5c518';
const BLUE = '#4fa3e0';
const RED = '#ff4444';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload?.length) {
    return (
      <div className="bg-surface-2 border border-border rounded px-3 py-2">
        <p className="text-xs font-mono text-muted mb-1">{label}</p>
        {payload.map((p: any) => (
          <p key={p.name} className="text-sm font-mono" style={{ color: p.fill || p.stroke }}>
            {p.value.toLocaleString(undefined, { maximumFractionDigits: 1 })} {p.name}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function MetricsChart({ metrics, stationId }: Props) {
  // Bar chart data — metric comparison
  const barData = [
    { name: 'Energy (kWh)', value: metrics.totalEnergyKwh, color: ACCENT },
    { name: 'Avg duration (min)', value: metrics.avgSessionDurationMin, color: YELLOW },
    { name: 'Peak power (kW)', value: metrics.peakPowerKw, color: BLUE },
  ];

  // Simulated per-metric trend line (illustrative with seed data sessions)
  const trendData = Array.from({ length: metrics.sessionCount || 1 }, (_, i) => ({
    session: `S${i + 1}`,
    energy: parseFloat((metrics.totalEnergyKwh / (metrics.sessionCount || 1) * (0.8 + Math.random() * 0.4)).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      {/* Bar chart */}
      <div>
        <p className="label mb-3">Metrics overview</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={barData} barSize={32}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: '#666', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#666', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {barData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Line chart — energy per session trend */}
      {metrics.sessionCount > 1 && (
        <div>
          <p className="label mb-3">Energy per session trend</p>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={trendData}>
              <CartesianGrid />
              <XAxis
                dataKey="session"
                tick={{ fill: '#666', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#666', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="energy"
                stroke={ACCENT}
                strokeWidth={2}
                dot={{ fill: ACCENT, r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: ACCENT }}
                name="kWh"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
