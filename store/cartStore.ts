import { create } from "zustand";
import type { MenuItem } from "../components/MenuItemCard";

export type CartLine = { item: MenuItem; price: number; qty: number };

type CartState = {
  restaurantId: string | null;
  lines: Record<string, CartLine>; // keyed by menu item id
  add: (item: MenuItem, price: number, restaurantId: string, qty?: number) => void;
  clear: () => void;
};

// One restaurant per cart: adding from another restaurant starts a fresh cart.
export const useCartStore = create<CartState>((set) => ({
  restaurantId: null,
  lines: {},
  add: (item, price, restaurantId, qty = 1) =>
    set((s) => {
      const lines = s.restaurantId === restaurantId ? s.lines : {};
      const total = (lines[item.id]?.qty ?? 0) + qty;
      return { restaurantId, lines: { ...lines, [item.id]: { item, price, qty: total } } };
    }),
  clear: () => set({ restaurantId: null, lines: {} }),
}));
