import { StyleSheet, Text, View } from "react-native";
import { colors, space } from "../constants/theme";
import { Button, Card, Pill, text } from "./ui";

export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  allergens: string[];
  diet_tags: string[];
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  discount_percent: number;
  discount_starts_at: string | null; // time like 19:00:00
  is_available: boolean;
};

// time strings compare fine as text
function discountActive(item: MenuItem) {
  if (!item.discount_percent || !item.discount_starts_at) return false;
  return new Date().toTimeString().slice(0, 8) >= item.discount_starts_at;
}

export function finalPrice(item: MenuItem) {
  const price = Number(item.price);
  return discountActive(item) ? price * (1 - item.discount_percent / 100) : price;
}

export function MenuItemCard({ item, onAdd }: { item: MenuItem; onAdd: () => void }) {
  const price = Number(item.price);
  const onSale = discountActive(item);
  const final = finalPrice(item);

  return (
    <Card style={!item.is_available && styles.off}>
      <View style={styles.top}>
        <Text style={[text.heading, styles.name]}>{item.name}</Text>
        <View style={styles.priceBox}>
          <Text style={styles.price}>€{final.toFixed(2)}</Text>
          {onSale && <Text style={styles.was}>€{price.toFixed(2)}</Text>}
        </View>
      </View>
      {onSale && <Pill label={`${item.discount_percent}% off until close`} bg={colors.saleSoft} fg={colors.sale} />}
      {item.description && <Text style={text.body}>{item.description}</Text>}
      <View style={styles.macros}>
        <Macro label="kcal" value={item.calories} />
        <Macro label="protein" value={item.protein_g} unit="g" />
        <Macro label="carbs" value={item.carbs_g} unit="g" />
        <Macro label="fat" value={item.fat_g} unit="g" />
      </View>
      <View style={styles.tags}>
        {item.diet_tags.map((t) => <Pill key={t} label={t} bg={colors.primarySoft} fg={colors.primaryDark} />)}
      </View>
      {item.allergens.length > 0 && (
        <Text style={styles.allergens}>Contains: {item.allergens.join(", ")}</Text>
      )}
      <Button title={item.is_available ? "Add to cart" : "Unavailable"} onPress={onAdd}
        disabled={!item.is_available} compact style={styles.add} />
    </Card>
  );
}

function Macro({ label, value, unit = "" }: { label: string; value: number | null; unit?: string }) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroValue}>{value ?? "?"}{value != null ? unit : ""}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  off: { opacity: 0.55 },
  top: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  name: { flex: 1 },
  priceBox: { alignItems: "flex-end" },
  price: { fontSize: 18, fontWeight: "800", color: colors.text },
  was: { fontSize: 12, color: colors.muted, textDecorationLine: "line-through" },
  macros: { flexDirection: "row", gap: space.sm, marginVertical: space.sm },
  macro: { flex: 1, backgroundColor: colors.bg, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  macroValue: { fontWeight: "700", color: colors.text },
  macroLabel: { fontSize: 11, color: colors.muted },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space.xs },
  allergens: { color: colors.warn, fontSize: 13 },
  add: { marginTop: space.sm },
});
