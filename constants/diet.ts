// The 14 allergens restaurants in the EU must declare
export const ALLERGENS = [
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soy",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupin",
  "molluscs",
] as const;

export const DIET_TAGS = [
  "halal",
  "kosher",
  "vegan",
  "vegetarian",
  "gluten-free",
] as const;

export type Allergen = (typeof ALLERGENS)[number];
export type DietTag = (typeof DIET_TAGS)[number];
