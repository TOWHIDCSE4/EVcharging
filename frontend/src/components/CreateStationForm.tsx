'use client';
import { useState } from 'react';
import { Plus, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { useCreateStation } from '@/hooks/useApi';

export function CreateStationForm() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    stationId: '',
    capacityKw: '',
    lat: '',
    lon: '',
  });
  const [success, setSuccess] = useState(false);

  const { mutate, isPending, isError, error, reset } = useCreateStation();

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    reset();
    setSuccess(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutate(
      {
        stationId: form.stationId.trim(),
        capacityKw: parseFloat(form.capacityKw),
        location: { lat: parseFloat(form.lat), lon: parseFloat(form.lon) },
      },
      {
        onSuccess: () => {
          setForm({ stationId: '', capacityKw: '', lat: '', lon: '' });
          setSuccess(true);
          setTimeout(() => setSuccess(false), 3000);
        },
      },
    );
  };

  const isValid =
    form.stationId.trim() &&
    !isNaN(parseFloat(form.capacityKw)) &&
    parseFloat(form.capacityKw) > 0 &&
    !isNaN(parseFloat(form.lat)) &&
    !isNaN(parseFloat(form.lon));

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="btn-ghost w-full flex items-center justify-center gap-2"
      >
        <Plus size={14} />
        New station
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 animate-fade-in">
      <div className="flex items-center justify-between mb-2">
        <span className="label">New station</span>
        <button type="button" onClick={() => setOpen(false)} className="text-muted hover:text-white text-xs font-mono">
          cancel
        </button>
      </div>

      <div>
        <label className="label block mb-1">Station ID</label>
        <input className="input" placeholder="st-4" value={form.stationId} onChange={set('stationId')} />
      </div>

      <div>
        <label className="label block mb-1">Capacity (kW)</label>
        <input className="input" type="number" min="0.1" step="0.1" placeholder="22" value={form.capacityKw} onChange={set('capacityKw')} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label block mb-1">Latitude</label>
          <input className="input" type="number" step="any" placeholder="35.68" value={form.lat} onChange={set('lat')} />
        </div>
        <div>
          <label className="label block mb-1">Longitude</label>
          <input className="input" type="number" step="any" placeholder="139.76" value={form.lon} onChange={set('lon')} />
        </div>
      </div>

      {isError && (
        <div className="flex items-center gap-2 text-accent-red text-xs font-mono p-2 bg-accent-red/10 rounded border border-accent-red/20">
          <AlertCircle size={12} />
          {(error as Error).message}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 text-accent-green text-xs font-mono p-2 bg-accent-green/10 rounded border border-accent-green/20">
          <CheckCircle size={12} />
          Station created successfully
        </div>
      )}

      <button type="submit" disabled={!isValid || isPending} className="btn-primary w-full flex items-center justify-center gap-2">
        {isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
        {isPending ? 'Creating…' : 'Create station'}
      </button>
    </form>
  );
}
