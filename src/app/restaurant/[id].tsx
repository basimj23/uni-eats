import { useState } from "react";
import { FlatList, StyleSheet, Switch, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MenuItemCard, finalPrice, type MenuItem } from "../../../components/MenuItemCard";
import { Button, Card, Field, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { confirm, notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";
import { useProfile } from "../../../lib/useProfile";
import { useCartStore } from "../../../store/cartStore";
import { conflicts, matchesFilter } from "../../../utils/dietFilter";

const toNum = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? undefined : Number(s));

export default function Restaurant() {
  // groupId is set when we come from a group order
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

  // wait for the profile so unsafe dishes don't flash up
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
    // always check, matters most with the filter off or in a group cart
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
      {!groupId && <Button title="Start a group order" variant="secondary" onPress={startGroup} />}
      <Card>
        <View style={styles.row}>
          <Text style={[text.body, styles.label]}>Hide items that do not fit my profile</Text>
          <Switch value={safeOnly} onValueChange={setSafeOnly}
            trackColor={{ true: colors.primary, false: colors.border }} />
        </View>
        <View style={styles.row}>
          <Field style={styles.input} placeholder="Min protein (g)" keyboardType="number-pad"
            value={minProtein} onChangeText={setMinProtein} />
          <Field style={styles.input} placeholder="Max calories" keyboardType="number-pad"
            value={maxCalories} onChangeText={setMaxCalories} />
        </View>
        {hidden > 0 && <Text style={styles.hidden}>{hidden} item(s) hidden by your filters</Text>}
      </Card>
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
        <View style={styles.bar}>
          <Text style={[text.body, styles.barText]}>{groupMsg || "Adding to the group order"}</Text>
          <Button title="Back to group" compact onPress={() => router.back()} />
        </View>
      )}
      {!groupId && count > 0 && (
        <View style={styles.bar}>
          <Text style={[text.heading, styles.barText]}>{count} item(s) · €{total.toFixed(2)}</Text>
          <Button title="Clear" variant="ghost" compact onPress={cart.clear} />
          <Button title="Checkout" compact onPress={() => router.push("/checkout")} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  msg: { padding: space.xl, color: colors.muted },
  list: { padding: space.lg, gap: space.md, maxWidth: 720, width: "100%", alignSelf: "center" },
  filters: { gap: space.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  label: { flex: 1 },
  input: { flex: 1 },
  hidden: { color: colors.warn, fontSize: 13 },
  disclaimer: { color: colors.muted, fontSize: 12, marginTop: space.sm },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.md,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  barText: { flex: 1 },
});
