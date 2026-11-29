import { useEffect, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Pill, text } from "../../../components/ui";
import { colors, radius, space } from "../../../constants/theme";
import { callFunction } from "../../../lib/callFunction";
import { notify } from "../../../lib/notify";
import { supabase } from "../../../lib/supabase";
import { splitBill, unitCents } from "../../../supabase/functions/_shared/splitBill";

type Dish = { name: string; price: number | string; discount_percent: number; discount_starts_at: string | null };
type Cart = {
  id: string;
  join_code: string;
  status: "open" | "locked" | "paid" | "cancelled";
  host_id: string;
  restaurant_id: string;
  restaurants: { name: string; delivery_fee: number | string };
};
type Member = { user_id: string; has_paid: boolean };
type Item = { id: string; user_id: string; quantity: number; menu_items: Dish };

const euro = (cents: number) => `€${(cents / 100).toFixed(2)}`;

export default function Group() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, error } = useQuery({
    queryKey: ["group", id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const [cart, members, items] = await Promise.all([
        supabase.from("group_carts")
          .select("id, join_code, status, host_id, restaurant_id, restaurants(name, delivery_fee)")
          .eq("id", id).single(),
        supabase.from("group_cart_members").select("user_id, has_paid").eq("group_cart_id", id),
        supabase.from("group_cart_items")
          .select("id, user_id, quantity, menu_items(name, price, discount_percent, discount_starts_at)")
          .eq("group_cart_id", id),
      ]);
      if (cart.error) throw cart.error;
      if (members.error) throw members.error;
      if (items.error) throw items.error;
      return {
        me: user!.id,
        cart: cart.data as unknown as Cart,
        members: members.data as Member[],
        items: items.data as unknown as Item[],
      };
    },
  });

  // live updates
  useEffect(() => {
    const channel = supabase.channel(`group-${id}`);
    for (const table of ["group_cart_items", "group_cart_members", "group_carts"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () =>
        queryClient.invalidateQueries({ queryKey: ["group", id] }));
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  if (error) return <Text style={styles.msg}>Error: {error.message}</Text>;
  if (!data) return <Text style={styles.msg}>Loading...</Text>;

  const { me, cart, members, items } = data;
  const isHost = cart.host_id === me;
  const now = new Date().toTimeString().slice(0, 8);
  const centsByUser: Record<string, number> = {};
  for (const i of items) {
    const m = i.menu_items;
    centsByUser[i.user_id] = (centsByUser[i.user_id] ?? 0) +
      i.quantity * unitCents(m.price, m.discount_percent, m.discount_starts_at, now);
  }
  const shares = splitBill(centsByUser, Math.round(Number(cart.restaurants.delivery_fee) * 100));
  const myShare = shares.find((s) => s.userId === me);
  const hasPaid = (uid: string) => members.find((m) => m.user_id === uid)?.has_paid ?? false;
  const paidCount = shares.filter((s) => hasPaid(s.userId)).length;
  const label = (uid: string) => (uid === me ? "You" : `Member ${members.findIndex((m) => m.user_id === uid) + 1}`);

  async function lock() {
    const { error } = await supabase.from("group_carts").update({ status: "locked" }).eq("id", id);
    if (error) notify("Could not lock", error.message);
  }

  async function removeItem(itemId: string) {
    const { error } = await supabase.from("group_cart_items").delete().eq("id", itemId);
    if (error) notify("Could not remove", error.message);
  }

  async function pay() {
    setBusy(true);
    // browsers block popups opened after an await, so open the tab first
    const tab = Platform.OS === "web" ? window.open("", "_blank") : null;
    try {
      const r = await callFunction<{ url: string; session_id: string }>("group-checkout", { group_cart_id: id });
      setSessionId(r.session_id);
      if (tab) tab.location.href = r.url;
      else await WebBrowser.openBrowserAsync(r.url);
    } catch (e) {
      tab?.close();
      notify("Payment failed", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPaid() {
    setBusy(true);
    try {
      const r = await callFunction<{ status: string; all_paid: boolean }>("group-confirm", { session_id: sessionId });
      if (r.status !== "paid") return notify("Not paid yet", "Finish paying on the Stripe page, then tap again.");
      setSessionId(null);
      queryClient.invalidateQueries({ queryKey: ["group", id] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      notify(r.all_paid ? "Order sent!" : "Payment received", r.all_paid
        ? "Everyone has paid, the restaurant has your order."
        : "Waiting for the others to pay.");
    } catch (e) {
      notify("Could not confirm", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const statusLabel = { open: "Open", locked: "Locked, ready to pay", paid: "Paid", cancelled: "Cancelled" }[cart.status];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={text.title}>{cart.restaurants.name}</Text>

      <View style={styles.codeBox}>
        <Text style={text.label}>Join code</Text>
        <Text style={styles.code}>{cart.join_code}</Text>
        <Text style={text.muted}>Share this with the people you are ordering with.</Text>
      </View>

      <View style={styles.statusRow}>
        <Pill label={statusLabel} bg={colors.primarySoft} fg={colors.primaryDark} />
        <Text style={text.muted}>
          {members.length} member(s)
          {cart.status === "locked" && ` · ${paidCount}/${shares.length} paid`}
        </Text>
      </View>

      {members.map((m) => {
        const mine = items.filter((i) => i.user_id === m.user_id);
        const share = shares.find((s) => s.userId === m.user_id);
        return (
          <Card key={m.user_id}>
            <View style={styles.statusRow}>
              <Text style={text.heading}>{label(m.user_id)}</Text>
              {m.has_paid && <Pill label="Paid" bg={colors.primary} fg="#fff" />}
            </View>
            {mine.length === 0 && <Text style={text.muted}>No dishes yet</Text>}
            {mine.map((i) => (
              <View key={i.id} style={styles.line}>
                <Text style={text.body}>{i.quantity} × {i.menu_items.name}</Text>
                {m.user_id === me && cart.status === "open" && (
                  <Button title="Remove" variant="danger" compact onPress={() => removeItem(i.id)} />
                )}
              </View>
            ))}
            {share && (
              <Text style={styles.share}>
                Items {euro(share.itemsCents)} + delivery {euro(share.feeCents)} = {euro(share.totalCents)}
              </Text>
            )}
          </Card>
        );
      })}

      {cart.status === "open" && (
        <Button title="Add dishes" variant="secondary" onPress={() => router.push({
          pathname: "/restaurant/[id]",
          params: { id: cart.restaurant_id, groupId: cart.id },
        })} />
      )}
      {cart.status === "open" && isHost && (
        <Button title="Lock cart and start payment" onPress={lock} disabled={shares.length === 0} />
      )}
      {cart.status === "open" && !isHost && (
        <Text style={text.muted}>Waiting for the host to lock the cart.</Text>
      )}

      {cart.status === "locked" && myShare && !hasPaid(me) && (
        <>
          <Button title={busy ? "Please wait..." : `Pay my share ${euro(myShare.totalCents)}`} onPress={pay} disabled={busy} />
          {sessionId && (
            <Card style={styles.hint}>
              <Text style={text.muted}>
                Test card 4242 4242 4242 4242, any future date, any CVC. After paying, close the Stripe page and tap below.
              </Text>
              <Button title="I've paid, confirm" variant="secondary" onPress={confirmPaid} disabled={busy} />
            </Card>
          )}
        </>
      )}
      {cart.status === "locked" && !myShare && <Text style={text.muted}>You have no dishes, so you do not pay.</Text>}
      {cart.status === "locked" && hasPaid(me) && <Text style={text.muted}>You paid. Waiting for the others.</Text>}
      {cart.status === "paid" && (
        <>
          <Text style={styles.done}>Everyone paid. The order is with the restaurant.</Text>
          <Button title="Go to home" onPress={() => router.replace("/(tabs)")} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  msg: { padding: space.xl, color: colors.muted },
  container: { padding: space.lg, gap: space.md, maxWidth: 560, width: "100%", alignSelf: "center" },
  codeBox: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.lg, alignItems: "center", gap: 4 },
  code: { fontSize: 36, fontWeight: "800", letterSpacing: 8, color: colors.primaryDark },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 2 },
  share: { color: colors.muted, fontSize: 13, marginTop: space.xs },
  hint: { gap: space.md },
  done: { color: colors.primaryDark, fontWeight: "700", fontSize: 16 },
});
