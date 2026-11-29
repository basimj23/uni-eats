import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useProfile } from "../lib/useProfile";
import { sumIntake } from "../utils/intake";

function Bar({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <View style={styles.row}>
      <Text>{label}: {Math.round(value)}{target ? ` / ${target}` : ""} {unit}</Text>
      {target ? (
        <View style={styles.track}>
          <View style={[styles.fill, value > target && styles.over, { width: `${pct}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

export function IntakeCard() {
  const { data: profile } = useProfile();

  const { data } = useQuery({
    queryKey: ["intake"],
    queryFn: async () => {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      // shortcut: counts orders placed today that are collected/delivered, there is no "collected at" time yet.
      const { data, error } = await supabase
        .from("orders")
        .select("order_items(quantity, menu_items(calories, protein_g, carbs_g, fat_g))")
        .in("status", ["collected", "delivered"])
        .gte("created_at", startOfToday.toISOString());
      if (error) throw error;
      const rows = (data as unknown as { order_items: Parameters<typeof sumIntake>[0] }[]).flatMap((o) => o.order_items);
      return sumIntake(rows);
    },
  });

  const intake = data ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Intake today</Text>
      <Bar label="Calories" value={intake.calories} target={profile?.daily_calorie_target ?? null} unit="kcal" />
      <Bar label="Protein" value={intake.protein} target={profile?.daily_protein_target ?? null} unit="g" />
      <Text style={styles.meta}>Carbs {Math.round(intake.carbs)} g · Fat {Math.round(intake.fat)} g</Text>
      <Text style={styles.meta}>Counts orders you have collected today.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 12, padding: 14, marginBottom: 8, gap: 6 },
  title: { fontWeight: "700", fontSize: 16 },
  row: { gap: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: "#eee", overflow: "hidden" },
  fill: { height: 8, backgroundColor: "#208AEF" },
  over: { backgroundColor: "#c0392b" },
  meta: { color: "#666", fontSize: 12 },
});
