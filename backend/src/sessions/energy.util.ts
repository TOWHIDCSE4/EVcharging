/**
 * Trapezoidal integration of power over time.
 * Returns energy in kWh.
 *
 * For each adjacent pair of events:
 *   energy += (P[i] + P[i+1]) / 2  *  Δt_hours
 *
 * This handles variable-interval telemetry correctly.
 */
export function integratePower(
  events: { timestamp: Date; powerKw: number }[],
): number {
  if (events.length < 2) return 0;

  const sorted = [...events].sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
  );

  let energyKwh = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const dtHours =
      (sorted[i + 1].timestamp.getTime() - sorted[i].timestamp.getTime()) /
      3_600_000;
    const avgPower = (sorted[i].powerKw + sorted[i + 1].powerKw) / 2;
    energyKwh += avgPower * dtHours;
  }

  return Math.round(energyKwh * 1000) / 1000;
}

export function durationMinutes(start: Date, end: Date): number {
  return Math.round(((end.getTime() - start.getTime()) / 60_000) * 10) / 10;
}
