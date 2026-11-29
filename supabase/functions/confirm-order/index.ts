import { cors, json, stripe, userClient } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = userClient(req);
    const { data: { user } } = await db.auth.getUser();
    if (!user) return json({ error: "Not logged in" }, 401);

    const { session_id } = await req.json();
    const session = await stripe(
      `checkout/sessions/${encodeURIComponent(session_id)}?expand[]=line_items`,
    );
    if (session.metadata?.user_id !== user.id) return json({ error: "Not your payment" }, 403);
    if (session.payment_status !== "paid") return json({ status: "unpaid" });

    // Tapping confirm twice must not create two orders.
    const existing = () =>
      db.from("orders").select("id").eq("stripe_session_id", session.id).maybeSingle();
    const found = await existing();
    if (found.data) return json({ status: "paid", order_id: found.data.id });

    const total = session.amount_total / 100;
    const { data: order, error } = await db.from("orders").insert({
      user_id: user.id,
      restaurant_id: session.metadata.restaurant_id,
      order_type: "pickup", // shortcut: pickup only, delivery comes with group carts
      pickup_time: session.metadata.pickup_time,
      subtotal: total,
      total,
      stripe_session_id: session.id,
    }).select("id").single();
    if (error) {
      if (error.code === "23505") return json({ status: "paid", order_id: (await existing()).data?.id });
      throw error;
    }

    // Stripe keeps line items in the order we sent them, matching metadata.items.
    const lines = session.line_items.data;
    const rows = session.metadata.items.split(",").map((pair: string, n: number) => {
      const [menu_item_id, quantity] = pair.split(":");
      return {
        order_id: order.id,
        menu_item_id,
        quantity: Number(quantity),
        unit_price: lines[n].price.unit_amount / 100,
      };
    });
    const { error: itemsError } = await db.from("order_items").insert(rows);
    if (itemsError) throw itemsError;

    return json({ status: "paid", order_id: order.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
