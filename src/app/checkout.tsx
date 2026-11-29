import { useState } from "react";
import { Button, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { callFunction } from "../../lib/callFunction";
import { notify } from "../../lib/notify";
import { useCartStore } from "../../store/cartStore";
import { pickupSlots } from "../../utils/pickupSlots";

const fmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function Checkout() {
  const router = useRouter();
  const { restaurantId, lines, clear } = useCartStore();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slots] = useState(() => pickupSlots());
  const [slot, setSlot] = useState<Date | null>(null);

  const rows = Object.values(lines);
  const total = rows.reduce((n, l) => n + l.qty * l.price, 0);

  async function pay() {
    setBusy(true);
    // Browsers block popups opened after an await, so open the tab first on web.
    const tab = Platform.OS === "web" ? window.open("", "_blank") : null;
    try {
      const { url, session_id } = await callFunction<{ url: string; session_id: string }>(
        "create-checkout",
        {
          restaurant_id: restaurantId,
          pickup_time: slot?.toISOString(),
          items: rows.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty })),
        },
      );
      setSessionId(session_id);
      if (tab) tab.location.href = url;
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      tab?.close();
      notify("Checkout failed", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPaid() {
    setBusy(true);
    try {
      const r = await callFunction<{ status: string }>("confirm-order", { session_id: sessionId });
      if (r.status === "paid") {
        clear();
        notify("Order placed", "Thank you!");
        router.replace("/(tabs)/orders");
      } else {
        notify("Not paid yet", "Finish paying on the Stripe page, then tap again.");
      }
    } catch (e) {
      notify("Could not confirm", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (rows.length === 0) return <Text style={styles.msg}>Your cart is empty.</Text>;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {rows.map((l) => (
        <Text key={l.item.id}>
          {l.qty} × {l.item.name} — €{(l.qty * l.price).toFixed(2)}
        </Text>
      ))}
      <Text style={styles.total}>Total: €{total.toFixed(2)}</Text>
      <Text style={styles.label}>Pickup time</Text>
      <View style={styles.row}>
        {slots.map((s) => (
          <Pressable key={s.getTime()} onPress={() => setSlot(s)}
            style={[styles.chip, slot?.getTime() === s.getTime() && styles.chipOn]}>
            <Text style={slot?.getTime() === s.getTime() && styles.chipTextOn}>{fmt(s)}</Text>
          </Pressable>
        ))}
      </View>
      <Button title={busy ? "Please wait..." : "Pay with Stripe"} onPress={pay} disabled={busy || !slot} />
      {sessionId && (
        <>
          <Text style={styles.hint}>
            Test mode: use card 4242 4242 4242 4242, any future date, any CVC. After paying, close the
            Stripe page and tap below.
          </Text>
          <Button title="I've paid, confirm my order" onPress={confirmPaid} disabled={busy} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  msg: { padding: 24 },
  container: { padding: 24, gap: 12 },
  total: { fontSize: 20, fontWeight: "700", marginVertical: 8 },
  hint: { color: "#666" },
  label: { fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: "#ccc", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: "#208AEF", borderColor: "#208AEF" },
  chipTextOn: { color: "#fff" },
});
