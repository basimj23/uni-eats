// Pure money logic shared by the app (to show the split) and the Edge Functions (to charge it).
// Everything is in integer cents so nobody is ever charged a fraction of a cent.

export type Share = { userId: string; itemsCents: number; feeCents: number; totalCents: number };

export function unitCents(
  price: number | string,
  discountPercent: number,
  startsAt: string | null, // Postgres time, "HH:MM:SS"
  nowTime: string, // "HH:MM:SS"
) {
  const onSale = discountPercent > 0 && !!startsAt && nowTime >= startsAt;
  return Math.round(Number(price) * 100 * (onSale ? 1 - discountPercent / 100 : 1));
}

// Each person pays their own items + an equal share of the delivery fee.
// Only people with items count as members of the split; leftover cents go to the first payers.
export function splitBill(itemsCentsByUser: Record<string, number>, deliveryFeeCents: number): Share[] {
  const ids = Object.keys(itemsCentsByUser).filter((id) => itemsCentsByUser[id] > 0).sort();
  if (ids.length === 0) return [];
  const base = Math.floor(deliveryFeeCents / ids.length);
  const extra = deliveryFeeCents - base * ids.length;
  return ids.map((userId, i) => {
    const feeCents = base + (i < extra ? 1 : 0);
    const itemsCents = itemsCentsByUser[userId];
    return { userId, itemsCents, feeCents, totalCents: itemsCents + feeCents };
  });
}
