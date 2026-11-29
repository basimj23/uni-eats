import { useState } from "react";
import { Button, FlatList, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MenuItemCard, finalPrice, type MenuItem } from "../../../components/MenuItemCard";
import { confirm, notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";
import { useProfile } from "../../../lib/useProfile";
import { useCartStore } from "../../../store/cartStore";
import { conflicts, matchesFilter } from "../../../utils/dietFilter";

const toNum = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? undefined : Number(s));

export default function Restaurant() {
  // groupId is set when we came from a group order: "Add" then goes into the shared cart.
  const { id, groupId } = useLocalSearchParams<{ id: string; groupId?: string }>();
  const [groupMsg, setGroupMsg] = useState("");
  const { data: profile, isLoading: profileLoading } = useProfile();
  const [safeOnly, setSafeOnly] = useState(true);
  const [minProtein, setMinProtein] = useState("");
  const [maxCalories, setMaxCalories] = useState("");
  const cart = useCartStore();
  const router = useRouter();

  const { data, error, isLoading } = useQuery({
    queryKey: ["menu", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menu_items").select("*").eq("restaurant_id", id).order("name");
      if (error) throw error;
      return data as MenuItem[];
    },
  });

  // Wait for the profile so unsafe dishes never flash before filtering.
  if (isLoading || profileLoading) return <Text style={styles.msg}>Loading...</Text>;
  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;

  const items = (data ?? []).filter((i) =>
    matchesFilter(i, {
      enabled: safeOnly,
      allergens: profile?.allergens ?? [],
      dietTags: profile?.diet_tags ?? [],
      minProtein: toNum(minProtein),
      maxCalories: toNum(maxCalories),
    }),
  );
  const hidden = (data?.length ?? 0) - items.length;

  async function addToCart(item: MenuItem) {
    if (!groupId && cart.restaurantId && cart.restaurantId !== id) {
      const ok = await confirm("Start a new cart?", "Your cart has items from another restaurant. Replace it?", "Replace");
      if (!ok) return;
    }
    // Matters most when the filter is off or in a group cart, but always checked.
    const issues = conflicts(item, { allergens: profile?.allergens ?? [], dietTags: profile?.diet_tags ?? [] });
    if (issues.length > 0) {
      const ok = await confirm("⚠️ Dietary warning", `${issues.join("\n")}\n\nAdd anyway?`, "Add anyway");
      if (!ok) return;
    }
    if (groupId) {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("group_cart_items")
        .insert({ group_cart_id: groupId, user_id: user!.id, menu_item_id: item.id });
      setGroupMsg(error ? `Could not add: ${error.message}` : `Added ${item.name} to the group order`);
      return;
    }
    cart.add(item, finalPrice(item), id);
  }

  async function startGroup() {
    const { data: cartId, error } = await supabase.rpc("create_group_cart", { rest: id });
    if (error) return notify("Could not start group order", error.message);
    router.push({ pathname: "/group/[id]", params: { id: cartId } });
  }

  const lines = Object.values(cart.lines);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);

  const header = (
    <View style={styles.filters}>
      {!groupId && <Button title="Start a group order" onPress={startGroup} />}
      <View style={styles.row}>
        <Text style={styles.label}>Hide items that do not fit my profile</Text>
        <Switch value={safeOnly} onValueChange={setSafeOnly} />
      </View>
      <View style={styles.row}>
        <TextInput style={styles.input} placeholder="Min protein (g)" keyboardType="number-pad"
          value={minProtein} onChangeText={setMinProtein} />
        <TextInput style={styles.input} placeholder="Max calories" keyboardType="number-pad"
          value={maxCalories} onChangeText={setMaxCalories} />
      </View>
      {hidden > 0 && <Text style={styles.hidden}>{hidden} item(s) hidden by your filters</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={styles.msg}>No items match your filters.</Text>}
        renderItem={({ item }) => <MenuItemCard item={item} onAdd={() => addToCart(item)} />}
        ListFooterComponent={
          <Text style={styles.disclaimer}>
            Allergen info is provided by restaurants. If you have a severe allergy, check with staff.
          </Text>
        }
      />
      {groupId && (
        <View style={styles.cartBar}>
          <Text style={styles.cartText}>{groupMsg || "Adding to the group order"}</Text>
          <Button title="Back to group" onPress={() => router.back()} />
        </View>
      )}
      {!groupId && count > 0 && (
        <View style={styles.cartBar}>
          <Text style={styles.cartText}>Cart: {count} item(s) · €{total.toFixed(2)}</Text>
          <Button title="Clear" onPress={cart.clear} />
          <Button title="Checkout" onPress={() => router.push("/checkout")} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  cartBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, borderTopWidth: 1, borderColor: "#ddd" },
  cartText: { fontWeight: "700" },
  msg: { padding: 24 },
  list: { padding: 16, gap: 12 },
  filters: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  label: { flex: 1, fontWeight: "600" },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10 },
  hidden: { color: "#b26a00" },
  disclaimer: { color: "#666", fontSize: 12, marginTop: 8 },
});
