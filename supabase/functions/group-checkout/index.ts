import { cors, json, stripe, userClient } from "../_shared/util.ts";
import { splitBill, unitCents } from "../_shared/splitBill.ts";

// shortcut: discount start times are compared in one fixed timezone, make it per-restaurant if you go multi-city.
const TZ = "Europe/Amsterdam";

// Charges ONE member for their own share: their dishes + delivery fee split between everyone with dishes.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = userClient(req);
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json({ error: "Not logged in" }, 401);

    const { group_cart_id } = await req.json();

    // Row-level security means non-members simply get "not found".
    const { data: cart } = await db.from("group_carts")
      .select("id, status, restaurant_id, restaurants(delivery_fee)")
      .eq("id", group_cart_id).maybeSingle();
    if (!cart) return json({ error: "Group order not found" }, 404);
    if (cart.status !== "locked") return json({ error: "The host has not locked the cart yet" }, 400);

    const { data: member } = await db.from("group_cart_members")
      .select("has_paid").eq("group_cart_id", cart.id).eq("user_id", user.id).maybeSingle();
    if (!member) return json({ error: "You are not in this group order" }, 403);
    if (member.has_paid) return json({ error: "You have already paid" }, 400);

    const { data: rows, error } = await db.from("group_cart_items")
      .select("user_id, quantity, menu_item_id, menu_items(name, price, discount_percent, discount_starts_at)")
      .eq("group_cart_id", cart.id);
    if (error) throw error;

    const now = new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hourCycle: "h23" });
    const unit = (r: any) =>
      unitCents(r.menu_items.price, r.menu_items.discount_percent, r.menu_items.discount_starts_at, now);

    const centsByUser: Record<string, number> = {};
    for (const r of rows) centsByUser[r.user_id] = (centsByUser[r.user_id] ?? 0) + r.quantity * unit(r);

    const feeCents = Math.round(Number(cart.restaurants.delivery_fee) * 100);
    const mine = splitBill(centsByUser, feeCents).find((s) => s.userId === user.id);
    if (!mine) return json({ error: "Add at least one dish before paying" }, 400);

    // Merge repeated adds of the same dish into one line.
    const dishes = new Map<string, { name: string; cents: number; qty: number }>();
    for (const r of rows.filter((r: any) => r.user_id === user.id)) {
      const d = dishes.get(r.menu_item_id) ?? { name: r.menu_items.name, cents: unit(r), qty: 0 };
      d.qty += r.quantity;
      dishes.set(r.menu_item_id, d);
    }

    const params = new URLSearchParams({
      mode: "payment",
      success_url: "https://example.com/paid", // shortcut: no hosted return page, user taps "I've paid" in the app
      cancel_url: "https://example.com/cancelled",
      "metadata[user_id]": user.id,
      "metadata[group_cart_id]": cart.id,
      "metadata[restaurant_id]": cart.restaurant_id,
      "metadata[fee_cents]": String(mine.feeCents),
    });
    const packed: string[] = [];
    let n = 0;
    for (const [menuItemId, d] of dishes) {
      params.set(`line_items[${n}][price_data][currency]`, "eur");
      params.set(`line_items[${n}][price_data][unit_amount]`, String(d.cents));
      params.set(`line_items[${n}][price_data][product_data][name]`, d.name);
      params.set(`line_items[${n}][quantity]`, String(d.qty));
      packed.push(`${menuItemId}:${d.qty}`);
      n++;
    }
    if (mine.feeCents > 0) {
      params.set(`line_items[${n}][price_data][currency]`, "eur");
      params.set(`line_items[${n}][price_data][unit_amount]`, String(mine.feeCents));
      params.set(`line_items[${n}][price_data][product_data][name]`, "Delivery (your share)");
      params.set(`line_items[${n}][quantity]`, "1");
    }
    // shortcut: items ride in Stripe metadata (500 char limit, about 11 dishes).
    if (packed.join(",").length > 500) throw new Error("Too many different dishes for one payment");
    params.set("metadata[items]", packed.join(","));

    const session = await stripe("checkout/sessions", params);
    return json({ url: session.url, session_id: session.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
