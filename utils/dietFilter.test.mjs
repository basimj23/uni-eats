// run: node utils/dietFilter.test.mjs
import assert from "node:assert/strict";
import { conflicts, matchesFilter } from "./dietFilter.ts";

const dish = { allergens: ["nuts"], diet_tags: ["vegan"], calories: 400, protein_g: 20 };
const base = { enabled: true, allergens: [], dietTags: [] };

assert.equal(matchesFilter(dish, base), true);
assert.equal(matchesFilter(dish, { ...base, allergens: ["nuts"] }), false); // allergy hides it
assert.equal(matchesFilter(dish, { ...base, dietTags: ["halal"] }), false); // missing diet tag
assert.equal(matchesFilter(dish, { ...base, dietTags: ["vegan"] }), true);
assert.equal(matchesFilter(dish, { ...base, enabled: false, allergens: ["nuts"] }), true); // filter off
assert.equal(matchesFilter(dish, { ...base, minProtein: 25 }), false);
assert.equal(matchesFilter(dish, { ...base, maxCalories: 300 }), false);
assert.equal(matchesFilter({ ...dish, calories: null }, { ...base, maxCalories: 500 }), false); // unknown macros
assert.deepEqual(conflicts(dish, { allergens: ["nuts"], dietTags: ["halal"] }), [
  "Contains nuts (your allergy)",
  "Not halal (your diet)",
]);
assert.deepEqual(conflicts(dish, { allergens: [], dietTags: ["vegan"] }), []);
console.log("dietFilter OK");
