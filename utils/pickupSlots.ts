// Pickup times on a 15-minute grid, starting at least `leadMin` minutes from now.
export function pickupSlots(now = new Date(), count = 8, stepMin = 15, leadMin = 15): Date[] {
  const step = stepMin * 60_000;
  const first = Math.ceil((now.getTime() + leadMin * 60_000) / step) * step;
  return Array.from({ length: count }, (_, i) => new Date(first + i * step));
}
