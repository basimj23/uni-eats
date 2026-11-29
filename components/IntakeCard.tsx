import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { colors, radius, space } from "../constants/theme";
import { supabase } from "../lib/supabase";
import { useProfile } from "../lib/useProfile";
import { sumIntake } from "../utils/intake";
import { Card, text } from "./ui";

function Bar({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={text.body}>{label}</Text>
        <Text style={text.muted}>{Math.round(value)}{target ? ` / ${target}` : ""} {unit}</Text>
      </View>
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
      // uses created_at, there's no collected-at column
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
    <Card style={styles.card}>
      <Text style={text.label}>Intake today</Text>
      <Bar label="Calories" value={intake.calories} target={profile?.daily_calorie_target ?? null} unit="kcal" />
      <Bar label="Protein" value={intake.protein} target={profile?.daily_protein_target ?? null} unit="g" />
      <Text style={text.muted}>Carbs {Math.round(intake.carbs)} g · Fat {Math.round(intake.fat)} g</Text>
      <Text style={styles.note}>Counts orders you have collected today.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  row: { gap: 6 },
  rowTop: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  over: { backgroundColor: colors.danger },
  note: { fontSize: 11, color: colors.muted },
});
