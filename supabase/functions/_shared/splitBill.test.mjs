// run: node supabase/functions/_shared/splitBill.test.mjs
import assert from "node:assert/strict";
import { splitBill, unitCents } from "./splitBill.ts";

// even split
let s = splitBill({ a: 1000, b: 500 }, 200);
assert.deepEqual(s.map((x) => x.totalCents), [1100, 600]);

// 100 / 3 = 34 + 33 + 33
s = splitBill({ c: 100, a: 100, b: 100 }, 100);
assert.deepEqual(s.map((x) => [x.userId, x.feeCents]), [["a", 34], ["b", 33], ["c", 33]]);
assert.equal(s.reduce((n, x) => n + x.feeCents, 0), 100);

// no items, no share of the fee
s = splitBill({ a: 800, b: 0 }, 150);
assert.equal(s.length, 1);
assert.equal(s[0].feeCents, 150);

// edge cases
assert.deepEqual(splitBill({}, 100), []);
assert.equal(splitBill({ a: 500 }, 0)[0].totalCents, 500);

// discount only from its start time
assert.equal(unitCents("10.00", 40, "19:00:00", "18:59:59"), 1000);
assert.equal(unitCents("10.00", 40, "19:00:00", "19:00:00"), 600);
assert.equal(unitCents("5.90", 0, null, "20:00:00"), 590);
console.log("splitBill OK");
