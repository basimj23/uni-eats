// Run: node utils/pickupSlots.test.mjs
import assert from "node:assert/strict";
import { pickupSlots } from "./pickupSlots.ts";

const now = new Date("2026-01-01T12:07:00Z");
const slots = pickupSlots(now, 3);
assert.equal(slots[0].toISOString(), "2026-01-01T12:30:00.000Z"); // 12:07 + 15 min, rounded up
assert.equal(slots[1].toISOString(), "2026-01-01T12:45:00.000Z");
assert.equal(pickupSlots(new Date("2026-01-01T12:00:00Z"), 1)[0].toISOString(), "2026-01-01T12:15:00.000Z"); // exact boundary
assert.ok(slots.every((s) => s.getTime() >= now.getTime() + 15 * 60_000));
console.log("pickupSlots OK");
