import { useEffect } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { colors, radius, space } from "../constants/theme";
import { supabase } from "../lib/supabase";

type Row = { id: string; status: string; restaurants: { name: string } | null };

// only orders that are still in progress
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

  // live updates when the status changes
  useEffect(() => {
    let cancelled = false; // screen might close before this resolves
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
            queryClient.invalidateQueries({ queryKey: ["intake"] });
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
        <Pressable key={o.id} style={[styles.banner, tone[o.status], o.status === "ready" && styles.ready]}
          onPress={() => router.push("/(tabs)/orders")}>
          <Text style={[styles.text, o.status === "ready" && styles.readyText]}>
            {MESSAGE[o.status](o.restaurants?.name ?? "The restaurant")}
          </Text>
          <Text style={[styles.sub, o.status === "ready" && styles.readyText]}>Tap to see your order</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.md, padding: space.lg, gap: 2 },
  ready: { backgroundColor: colors.primary },
  readyText: { color: "#fff" },
  text: { fontWeight: "700", fontSize: 15, color: colors.text },
  sub: { color: colors.muted, fontSize: 12 },
});

const tone: Record<string, { backgroundColor: string }> = {
  awaiting_group: { backgroundColor: colors.warnSoft },
  placed: { backgroundColor: colors.primarySoft },
  preparing: { backgroundColor: colors.warnSoft },
  ready: { backgroundColor: colors.primary },
};
