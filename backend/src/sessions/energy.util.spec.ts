import { integratePower, durationMinutes } from './energy.util';

describe('integratePower', () => {
  it('returns 0 for empty events', () => {
    expect(integratePower([])).toBe(0);
  });

  it('returns 0 for a single event', () => {
    expect(integratePower([{ timestamp: new Date(), powerKw: 10 }])).toBe(0);
  });

  it('calculates energy correctly for constant power', () => {
    // 10 kW for exactly 1 hour = 10 kWh
    const events = [
      { timestamp: new Date('2025-09-01T09:00:00Z'), powerKw: 10 },
      { timestamp: new Date('2025-09-01T10:00:00Z'), powerKw: 10 },
    ];
    expect(integratePower(events)).toBe(10);
  });

  it('calculates trapezoidal area correctly for variable power', () => {
    // 0 kW at t=0, 20 kW at t=1h → triangle: avg 10 kW * 1h = 10 kWh
    const events = [
      { timestamp: new Date('2025-09-01T09:00:00Z'), powerKw: 0 },
      { timestamp: new Date('2025-09-01T10:00:00Z'), powerKw: 20 },
    ];
    expect(integratePower(events)).toBe(10);
  });

  it('handles multi-segment integration', () => {
    // 10 kW for 30min, then 20 kW for 30min
    // segment 1: (10+10)/2 * 0.5h = 5 kWh
    // segment 2: (10+20)/2 * 0.5h = 7.5 kWh → total 12.5 kWh
    const events = [
      { timestamp: new Date('2025-09-01T09:00:00Z'), powerKw: 10 },
      { timestamp: new Date('2025-09-01T09:30:00Z'), powerKw: 10 },
      { timestamp: new Date('2025-09-01T10:00:00Z'), powerKw: 20 },
    ];
    expect(integratePower(events)).toBe(12.5);
  });

  it('sorts events by timestamp before integrating', () => {
    const events = [
      { timestamp: new Date('2025-09-01T10:00:00Z'), powerKw: 20 },
      { timestamp: new Date('2025-09-01T09:00:00Z'), powerKw: 0 },
    ];
    // Same as variable power test above: 10 kWh
    expect(integratePower(events)).toBe(10);
  });
});

describe('durationMinutes', () => {
  it('calculates duration correctly', () => {
    const start = new Date('2025-09-01T09:00:00Z');
    const end = new Date('2025-09-01T09:30:00Z');
    expect(durationMinutes(start, end)).toBe(30);
  });

  it('handles fractional minutes', () => {
    const start = new Date('2025-09-01T09:00:00Z');
    const end = new Date('2025-09-01T09:00:45Z'); // 45 seconds = 0.75 min
    expect(durationMinutes(start, end)).toBe(0.8); // rounded to 1dp
  });
});
