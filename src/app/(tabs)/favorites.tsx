import { Button, FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { finalPrice, type MenuItem } from "../../../components/MenuItemCard";
import { confirm, notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";
import { useProfile } from "../../../lib/useProfile";
import { useCartStore } from "../../../store/cartStore";
import { conflicts } from "../../../utils/dietFilter";

type Favorite = {
  id: string;
  name: string;
  restaurant_id: string;
  items: { menu_item_id: string; quantity: number }[];
  restaurants: { name: string } | null;
};

export default function Favorites() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const cart = useCartStore();
  const { data: profile } = useProfile();

  const { data, error, isLoading } = useQuery({
    queryKey: ["favorites"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("id, name, restaurant_id, items, restaurants(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Favorite[];
    },
  });

  // One tap: rebuild the cart from the saved order (current prices, current availability), then go pay.
  async function reorder(fav: Favorite) {
    const { data: menu, error } = await supabase.from("menu_items").select("*")
      .in("id", fav.items.map((i) => i.menu_item_id)).eq("is_available", true);
    if (error) return notify("Could not reorder", error.message);

    const available = fav.items.filter((i) => menu.some((m) => m.id === i.menu_item_id));
    if (available.length === 0) return notify("Unavailable", "None of these dishes are available right now.");
    if (available.length < fav.items.length) {
      const ok = await confirm("Some dishes are unavailable", "Order the rest?", "Order the rest");
      if (!ok) return;
    }

    // Your profile may have changed since you saved this order.
    const issues = (menu as MenuItem[]).flatMap((m) =>
      conflicts(m, { allergens: profile?.allergens ?? [], dietTags: profile?.diet_tags ?? [] })
        .map((c) => `${m.name}: ${c}`));
    if (issues.length > 0) {
      const ok = await confirm("⚠️ Dietary warning", `${issues.join("\n")}\n\nOrder anyway?`, "Order anyway");
      if (!ok) return;
    }

    cart.clear();
    for (const line of available) {
      const m = (menu as MenuItem[]).find((x) => x.id === line.menu_item_id)!;
      cart.add(m, finalPrice(m), fav.restaurant_id, line.quantity);
    }
    router.push("/checkout");
  }

  async function remove(id: string) {
    const { error } = await supabase.from("favorites").delete().eq("id", id);
    if (error) return notify("Could not delete", error.message);
    queryClient.invalidateQueries({ queryKey: ["favorites"] });
  }

  if (isLoading) return <Text style={styles.msg}>Loading...</Text>;
  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;

  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(f) => f.id}
      ListEmptyComponent={<Text style={styles.msg}>No favorites yet. Save one from the Orders tab.</Text>}
      renderItem={({ item: f }) => (
        <View style={styles.card}>
          <Text style={styles.name}>{f.name}</Text>
          <Text style={styles.meta}>
            {f.restaurants?.name ?? "Restaurant"} · {f.items.reduce((n, i) => n + i.quantity, 0)} item(s)
          </Text>
          <Button title="Reorder" onPress={() => reorder(f)} />
          <Button title="Delete" color="#c0392b" onPress={() => remove(f.id)} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: 24 },
  list: { padding: 16, gap: 12 },
  card: { borderWidth: 1, borderColor: "#ddd", borderRadius: 12, padding: 16, gap: 6 },
  name: { fontSize: 18, fontWeight: "700" },
  meta: { color: "#666" },
});
