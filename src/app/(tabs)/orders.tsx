import { useEffect } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, StatusPill, text } from "../../../components/ui";
import { colors, space } from "../../../constants/theme";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";

type Order = {
  id: string;
  status: string;
  total: number | string;
  pickup_time: string | null;
  order_type: string;
  created_at: string;
  restaurants: { name: string } | null;
  restaurant_id: string;
  order_items: { menu_item_id: string; quantity: number; menu_items: { name: string } | null }[];
  ahead: number | null; // orders ahead of this one
};

const ACTIVE = ["placed", "preparing"];
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function Orders() {
  const queryClient = useQueryClient();

  const { data, error, isLoading } = useQuery({
    queryKey: ["orders"],
    // other people's orders don't come through realtime, so poll as well
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, total, pickup_time, order_type, created_at, restaurant_id, restaurants(name), order_items(menu_item_id, quantity, menu_items(name))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const orders = data as unknown as Omit<Order, "ahead">[];
      return Promise.all(
        orders.map(async (o): Promise<Order> => {
          if (!ACTIVE.includes(o.status)) return { ...o, ahead: null };
          const { data: ahead } = await supabase.rpc("orders_ahead", { o: o.id });
          return { ...o, ahead: typeof ahead === "number" ? ahead : null };
        }),
      );
    },
  });

  // refresh when the status changes
  useEffect(() => {
    let cancelled = false; // screen might close before this resolves
    let channel: ReturnType<typeof supabase.channel> | undefined;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (cancelled || !user) return;
      channel = supabase
        .channel(`orders-${user.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
          () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [queryClient]);

  async function saveFavorite(o: Order) {
    const first = o.order_items[0]?.menu_items?.name ?? "My order";
    const more = o.order_items.length - 1;
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("favorites").insert({
      user_id: user!.id,
      restaurant_id: o.restaurant_id,
      name: more > 0 ? `${first} + ${more} more` : first,
      items: o.order_items.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity })),
    });
    notify(error ? "Could not save" : "Saved to favorites", error?.message);
  }

  if (isLoading) return <Text style={styles.msg}>Loading...</Text>;
  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;

  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(o) => o.id}
      ListEmptyComponent={<Text style={styles.msg}>No orders yet.</Text>}
      renderItem={({ item: o }) => (
        <Card>
          <View style={styles.row}>
            <Text style={text.heading}>{o.restaurants?.name ?? "Restaurant"}</Text>
            <Text style={text.heading}>€{Number(o.total).toFixed(2)}</Text>
          </View>
          <Text style={text.body}>{o.order_items.map((i) => `${i.quantity} × ${i.menu_items?.name ?? "item"}`).join(", ")}</Text>
          <Text style={text.muted}>
            {o.order_type === "delivery" ? "Group delivery" : `Pickup ${o.pickup_time ? time(o.pickup_time) : "as soon as possible"}`}
            {o.ahead != null && ` · ${o.ahead} order(s) ahead of you`}
          </Text>
          <View style={styles.footer}>
            <StatusPill status={o.status} />
            <Button title="Save as favorite" variant="ghost" compact onPress={() => saveFavorite(o)} />
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  msg: { padding: space.xl, color: colors.muted },
  list: { padding: space.lg, gap: space.md, maxWidth: 720, width: "100%", alignSelf: "center" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: space.sm },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.sm },
});
