import { adminClient, cors, json, stripe, userClient } from "../_shared/util.ts";

// After a member pays: record their order (held back as 'awaiting_group') and mark them paid.
// When every member with dishes has paid, all the held orders are released to the restaurant.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { data: { user } } = await userClient(req).auth.getUser();
    if (!user) return json({ error: "Not logged in" }, 401);

    const { session_id } = await req.json();
    const session = await stripe(
      `checkout/sessions/${encodeURIComponent(session_id)}?expand[]=line_items`,
    );
    const meta = session.metadata ?? {};
    if (meta.user_id !== user.id || !meta.group_cart_id) return json({ error: "Not your payment" }, 403);
    if (session.payment_status !== "paid") return json({ status: "unpaid" });

    // Server-side writes: members cannot touch each other's orders or has_paid under RLS.
    const admin = adminClient();
    const cartId = meta.group_cart_id;
    const feeCents = Number(meta.fee_cents);

    const { data: order, error } = await admin.from("orders").insert({
      user_id: user.id,
      restaurant_id: meta.restaurant_id,
      group_cart_id: cartId,
      order_type: "delivery",
      status: "awaiting_group",
      subtotal: (session.amount_total - feeCents) / 100,
      delivery_fee_share: feeCents / 100,
      total: session.amount_total / 100,
      stripe_session_id: session.id,
    }).select("id").single();

    if (error && error.code !== "23505") throw error; // 23505 = already recorded, confirming twice is fine
    if (order) {
      const lines = session.line_items.data; // same order as meta.items; a fee line (if any) comes last
      const rows = meta.items.split(",").map((pair: string, n: number) => {
        const [menu_item_id, quantity] = pair.split(":");
        return {
          order_id: order.id,
          menu_item_id,
          quantity: Number(quantity),
          unit_price: lines[n].price.unit_amount / 100,
        };
      });
      const { error: itemsError } = await admin.from("order_items").insert(rows);
      if (itemsError) throw itemsError;
    }

    await admin.from("group_cart_members").update({ has_paid: true })
      .eq("group_cart_id", cartId).eq("user_id", user.id);

    // Has everyone who ordered something paid?
    const { data: items } = await admin.from("group_cart_items").select("user_id").eq("group_cart_id", cartId);
    const { data: paid } = await admin.from("group_cart_members")
      .select("user_id").eq("group_cart_id", cartId).eq("has_paid", true);
    const payers = new Set((items ?? []).map((r: { user_id: string }) => r.user_id));
    const allPaid = [...payers].every((id) => (paid ?? []).some((p: { user_id: string }) => p.user_id === id));

    if (allPaid) {
      await admin.from("group_carts").update({ status: "paid" }).eq("id", cartId).eq("status", "locked");
      await admin.from("orders").update({ status: "placed" })
        .eq("group_cart_id", cartId).eq("status", "awaiting_group");
    }
    return json({ status: "paid", all_paid: allPaid });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
});
