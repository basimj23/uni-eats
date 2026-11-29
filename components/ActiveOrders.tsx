import { useEffect } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

type Row = { id: string; status: string; restaurants: { name: string } | null };

// Only orders that are still in progress are shown.
const MESSAGE: Record<string, (restaurant: string) => string> = {
  awaiting_group: () => "Waiting for the others in your group to pay",
  placed: (r) => `Your order has been sent to ${r}`,
  preparing: (r) => `${r} is preparing your order`,
  ready: (r) => `Your order at ${r} is ready to collect!`,
};

export function ActiveOrders() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["active-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, restaurants(name)")
        .in("status", Object.keys(MESSAGE))
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as unknown as Row[];
    },
  });

  // Status changes (placed -> preparing -> ready) show up here without a refresh.
  useEffect(() => {
    let cancelled = false; // the screen can unmount before getUser() resolves
    let channel: ReturnType<typeof supabase.channel> | undefined;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (cancelled || !user) return;
      channel = supabase
        .channel(`active-orders-${user.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` },
          () => {
            queryClient.invalidateQueries({ queryKey: ["active-orders"] });
            queryClient.invalidateQueries({ queryKey: ["intake"] }); // collected orders change today's intake
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return (
    <>
      {(data ?? []).map((o) => (
        <Pressable key={o.id} style={[styles.banner, o.status === "ready" && styles.ready]}
          onPress={() => router.push("/(tabs)/orders")}>
          <Text style={styles.text}>{MESSAGE[o.status](o.restaurants?.name ?? "The restaurant")}</Text>
          <Text style={styles.sub}>Tap to see your order</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: "#E6F4FE", borderRadius: 12, padding: 14, marginBottom: 8, gap: 2 },
  ready: { backgroundColor: "#E8F5E9" },
  text: { fontWeight: "700" },
  sub: { color: "#666", fontSize: 12 },
});
