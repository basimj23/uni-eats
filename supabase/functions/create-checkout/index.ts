import { cors, json, stripe, userClient } from "../_shared/util.ts";

// shortcut: discount start times are compared in one fixed timezone, make it per-restaurant if you go multi-city.
const TZ = "Europe/Amsterdam";

type CartItem = { menu_item_id: string; quantity: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = userClient(req);
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json({ error: "Not logged in" }, 401);

    const { restaurant_id, items, pickup_time } = (await req.json()) as {
      restaurant_id: string;
      items: CartItem[];
      pickup_time: string;
    };
    const pickup = new Date(pickup_time);
    if (isNaN(pickup.getTime()) || pickup.getTime() < Date.now()) {
      return json({ error: "Pick a pickup time in the future" }, 400);
    }
    if (!restaurant_id || !Array.isArray(items) || items.length === 0 ||
        items.some((i) => !Number.isInteger(i.quantity) || i.quantity < 1)) {
      return json({ error: "Invalid cart" }, 400);
    }

    // Prices come from the database, never from the app.
    const { data: menu, error } = await db.from("menu_items").select("*")
      .eq("restaurant_id", restaurant_id)
      .eq("is_available", true)
      .in("id", items.map((i) => i.menu_item_id));
    if (error) throw error;

    const now = new Date().toLocaleTimeString("en-GB", { timeZone: TZ, hourCycle: "h23" });
    const params = new URLSearchParams({
      mode: "payment",
      success_url: "https://example.com/paid", // shortcut: no hosted return page, user taps "I've paid" in the app
      cancel_url: "https://example.com/cancelled",
      "metadata[user_id]": user.id,
      "metadata[restaurant_id]": restaurant_id,
      "metadata[pickup_time]": pickup.toISOString(),
    });
    const meta: string[] = [];

    items.forEach((it, n) => {
      const m = menu.find((x) => x.id === it.menu_item_id);
      if (!m) throw new Error("An item in your cart is no longer available");
      const onSale = m.discount_percent > 0 && m.discount_starts_at && now >= m.discount_starts_at;
      const price = Number(m.price) * (onSale ? 1 - m.discount_percent / 100 : 1);
      params.set(`line_items[${n}][price_data][currency]`, "eur");
      params.set(`line_items[${n}][price_data][unit_amount]`, String(Math.round(price * 100)));
      params.set(`line_items[${n}][price_data][product_data][name]`, m.name);
      params.set(`line_items[${n}][quantity]`, String(it.quantity));
      meta.push(`${m.id}:${it.quantity}`);
    });

    // shortcut: items ride in Stripe metadata (500 char limit, about 11 dishes), store a pending order instead if carts get bigger.
    const packed = meta.join(",");
    if (packed.length > 500) throw new Error("Cart too large for one checkout");
    params.set("metadata[items]", packed);

    const session = await stripe("checkout/sessions", params);
    return json({ url: session.url, session_id: session.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
