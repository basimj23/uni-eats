// Run: node utils/intake.test.mjs
import assert from "node:assert/strict";
import { sumIntake } from "./intake.ts";

const bowl = { calories: 500, protein_g: "30.5", carbs_g: 40, fat_g: 10 };
const empty = { calories: 0, protein: 0, carbs: 0, fat: 0 };

assert.deepEqual(sumIntake([]), empty);
assert.deepEqual(sumIntake([{ quantity: 2, menu_items: bowl }]), { calories: 1000, protein: 61, carbs: 80, fat: 20 });
// unknown macros and deleted dishes count as 0
assert.deepEqual(
  sumIntake([
    { quantity: 1, menu_items: { calories: null, protein_g: null, carbs_g: null, fat_g: null } },
    { quantity: 3, menu_items: null },
  ]),
  empty,
);
console.log("intake OK");
