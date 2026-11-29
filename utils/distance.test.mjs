// run: node utils/distance.test.mjs
import assert from "node:assert/strict";
import { distanceKm, formatDistance, walkMinutes } from "./distance.ts";

const faculty = { latitude: 46.080565, longitude: 18.211856 };
const szechenyi = { latitude: 46.0763, longitude: 18.228 };

assert.equal(distanceKm(faculty, faculty), 0);
// about 1.3 km between the faculty and Széchenyi tér
const d = distanceKm(faculty, szechenyi);
assert.ok(d > 1.2 && d < 1.4, `got ${d}`);
// symmetric
assert.equal(distanceKm(faculty, szechenyi).toFixed(6), distanceKm(szechenyi, faculty).toFixed(6));

assert.equal(formatDistance(0.347), "350 m");
assert.equal(formatDistance(1.26), "1.3 km");
assert.equal(walkMinutes(0.4), 6); // 0.4 km -> 6 min
assert.equal(walkMinutes(0.001), 1); // never 0 minutes
console.log("distance OK");
