import { useCallback, useSyncExternalStore } from "react";

const KEY = "annual64.cart.v1";

export interface CartState {
  /** dish id -> plates */
  items: Record<string, number>;
  zoneId: string | null;
  /** tracking links of orders placed from this device, newest first */
  orders: string[];
}

const EMPTY: CartState = { items: {}, zoneId: null, orders: [] };
let cached: CartState | null = null;
const listeners = new Set<() => void>();

function read(): CartState {
  if (cached) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const p = parsed as Partial<CartState>;
        const items: Record<string, number> = {};
        for (const [id, qty] of Object.entries(p.items ?? {})) {
          if (typeof qty === "number" && qty > 0) items[id] = Math.min(50, Math.floor(qty));
        }
        cached = {
          items,
          zoneId: typeof p.zoneId === "string" ? p.zoneId : null,
          orders: Array.isArray(p.orders) ? p.orders.filter((t) => typeof t === "string").slice(0, 20) : [],
        };
        return cached;
      }
    }
  } catch {
    // Storage blocked or corrupted: start with an empty cart.
  }
  cached = EMPTY;
  return cached;
}

function write(next: CartState) {
  cached = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Keep the cart in memory when storage is unavailable.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cached = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart() {
  const state = useSyncExternalStore(subscribe, read, () => EMPTY);

  const setQuantity = useCallback((dishId: string, quantity: number) => {
    const current = read();
    const items = { ...current.items };
    if (quantity <= 0) delete items[dishId];
    else items[dishId] = Math.min(50, quantity);
    write({ ...current, items });
  }, []);

  const setZone = useCallback((zoneId: string | null) => write({ ...read(), zoneId }), []);

  const keepOnly = useCallback((dishIds: ReadonlySet<string>) => {
    const current = read();
    const items: Record<string, number> = {};
    for (const [id, qty] of Object.entries(current.items)) if (dishIds.has(id)) items[id] = qty;
    write({ ...current, items });
  }, []);

  const completeOrder = useCallback((trackingToken: string) => {
    const current = read();
    write({ ...current, items: {}, orders: [trackingToken, ...current.orders.filter((t) => t !== trackingToken)].slice(0, 20) });
  }, []);

  return { ...state, setQuantity, setZone, keepOnly, completeOrder };
}
