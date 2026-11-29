import { Button, StyleSheet, Text, View } from "react-native";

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
  discount_starts_at: string | null; // Postgres time, "HH:MM:SS"
  is_available: boolean;
};

// "HH:MM:SS" strings compare correctly as text.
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
    <View style={[styles.card, !item.is_available && styles.off]}>
      <View style={styles.top}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.price}>€{final.toFixed(2)}</Text>
      </View>
      {onSale && (
        <Text style={styles.badge}>
          🔥 {item.discount_percent}% off (was €{price.toFixed(2)})
        </Text>
      )}
      {item.description && <Text>{item.description}</Text>}
      <Text style={styles.macros}>
        {item.calories ?? "?"} kcal · P {item.protein_g ?? "?"}g · C {item.carbs_g ?? "?"}g · F {item.fat_g ?? "?"}g
      </Text>
      {item.diet_tags.length > 0 && <Text style={styles.tags}>{item.diet_tags.join(" · ")}</Text>}
      {item.allergens.length > 0 && <Text style={styles.allergens}>Contains: {item.allergens.join(", ")}</Text>}
      <Button title="Add to cart" onPress={onAdd} disabled={!item.is_available} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 12, padding: 16, gap: 4 },
  off: { opacity: 0.5 },
  top: { flexDirection: "row", justifyContent: "space-between" },
  name: { fontSize: 16, fontWeight: "700", flex: 1 },
  price: { fontSize: 16, fontWeight: "700" },
  badge: { color: "#c0392b", fontWeight: "600" },
  macros: { color: "#444" },
  tags: { color: "#2e7d32" },
  allergens: { color: "#b26a00" },
});
