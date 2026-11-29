import { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Button, Card, Chip, text } from "../../components/ui";
import { colors, space } from "../../constants/theme";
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
  const [slot, setSlot] = useState<Date | null>(null); // null = as soon as possible

  const rows = Object.values(lines);
  const total = rows.reduce((n, l) => n + l.qty * l.price, 0);

  async function pay() {
    setBusy(true);
    // browsers block popups opened after an await, so open the tab first
    const tab = Platform.OS === "web" ? window.open("", "_blank") : null;
    try {
      const { url, session_id } = await callFunction<{ url: string; session_id: string }>(
        "create-checkout",
        {
          restaurant_id: restaurantId,
          pickup_time: slot ? slot.toISOString() : undefined,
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
      <Card>
        <Text style={text.label}>Your order</Text>
        {rows.map((l) => (
          <View key={l.item.id} style={styles.line}>
            <Text style={text.body}>{l.qty} × {l.item.name}</Text>
            <Text style={text.body}>€{(l.qty * l.price).toFixed(2)}</Text>
          </View>
        ))}
        <View style={[styles.line, styles.totalLine]}>
          <Text style={text.heading}>Total</Text>
          <Text style={text.heading}>€{total.toFixed(2)}</Text>
        </View>
      </Card>

      <Text style={text.label}>When do you want it?</Text>
      <View style={styles.row}>
        <Chip label="Now (as soon as possible)" selected={slot === null} onPress={() => setSlot(null)} />
        {slots.map((s) => (
          <Chip key={s.getTime()} label={fmt(s)} selected={slot?.getTime() === s.getTime()} onPress={() => setSlot(s)} />
        ))}
      </View>

      <Button title={busy ? "Please wait..." : "Pay with Stripe"} onPress={pay} disabled={busy} />
      {sessionId && (
        <Card style={styles.hint}>
          <Text style={text.muted}>
            Test mode: use card 4242 4242 4242 4242, any future date, any CVC. After paying, close the
            Stripe page and tap below.
          </Text>
          <Button title="I've paid, confirm my order" variant="secondary" onPress={confirmPaid} disabled={busy} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  msg: { padding: space.xl, color: colors.muted },
  container: { padding: space.lg, gap: space.md, maxWidth: 560, width: "100%", alignSelf: "center" },
  line: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  totalLine: { borderTopWidth: 1, borderColor: colors.border, marginTop: space.sm, paddingTop: space.md },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  hint: { gap: space.md },
});
