type Item = {
  allergens: string[];
  diet_tags: string[];
  calories: number | null;
  protein_g: number | null;
};

export type DietFilter = {
  enabled: boolean; // false = show everything
  allergens: string[]; // profile allergies
  dietTags: string[]; // profile diets the dish must satisfy
  minProtein?: number;
  maxCalories?: number;
};

// Human-readable reasons a dish clashes with a profile; empty = safe.
export function conflicts(
  item: Pick<Item, "allergens" | "diet_tags">,
  profile: Pick<DietFilter, "allergens" | "dietTags">,
) {
  return [
    ...item.allergens.filter((a) => profile.allergens.includes(a)).map((a) => `Contains ${a} (your allergy)`),
    ...profile.dietTags.filter((t) => !item.diet_tags.includes(t)).map((t) => `Not ${t} (your diet)`),
  ];
}

// An item with unknown (null) macros fails a macro filter that is set.
export function matchesFilter(item: Item, f: DietFilter) {
  if (f.enabled && conflicts(item, f).length > 0) return false;
  if (f.minProtein != null && (item.protein_g ?? -1) < f.minProtein) return false;
  if (f.maxCalories != null && (item.calories ?? Infinity) > f.maxCalories) return false;
  return true;
}
