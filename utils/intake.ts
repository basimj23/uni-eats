type Row = {
  quantity: number;
  menu_items: {
    calories: number | null;
    protein_g: number | string | null;
    carbs_g: number | string | null;
    fat_g: number | string | null;
  } | null;
};

export type Intake = { calories: number; protein: number; carbs: number; fat: number };

// Unknown (null) macros count as 0, so the total never overstates what was eaten.
export function sumIntake(rows: Row[]): Intake {
  const total = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const { quantity, menu_items: m } of rows) {
    if (!m) continue;
    total.calories += quantity * Number(m.calories ?? 0);
    total.protein += quantity * Number(m.protein_g ?? 0);
    total.carbs += quantity * Number(m.carbs_g ?? 0);
    total.fat += quantity * Number(m.fat_g ?? 0);
  }
  return total;
}
