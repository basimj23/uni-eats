// money maths shared by the app and the edge functions
// all integer cents

export type Share = { userId: string; itemsCents: number; feeCents: number; totalCents: number };

export function unitCents(
  price: number | string,
  discountPercent: number,
  startsAt: string | null, // time like 19:00:00
  nowTime: string,
) {
  const onSale = discountPercent > 0 && !!startsAt && nowTime >= startsAt;
  return Math.round(Number(price) * 100 * (onSale ? 1 - discountPercent / 100 : 1));
}

// everyone pays their items plus an equal share of delivery
// only people with items count, spare cents go to the first payers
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
