import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type AdminOrder = Tables<"orders"> & { order_items: Tables<"order_items">[] };
export type Dish = Tables<"dishes">;
export type Category = Tables<"categories">;
export type Zone = Tables<"delivery_zones">;

const ACTIVE = ["received", "confirmed", "out_for_delivery"] as const;
const DONE = ["delivered", "cancelled"] as const;

export const adminOrdersQuery = (businessId: string, show: "active" | "done") =>
  queryOptions({
    queryKey: ["admin", "orders", businessId, show],
    refetchInterval: 30_000,
    queryFn: async (): Promise<AdminOrder[]> => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("business_id", businessId)
        .in("status", show === "active" ? [...ACTIVE] : [...DONE])
        .order("created_at", { ascending: show === "active" })
        .order("id")
        .limit(show === "active" ? 200 : 50);
      if (error) throw new Error(error.message);
      return data.map((o) => ({
        ...o,
        order_items: [...o.order_items].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)),
      }));
    },
  });

export const adminDishesQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["admin", "dishes", businessId],
    queryFn: async (): Promise<Dish[]> => {
      const { data, error } = await supabase.from("dishes").select("*").eq("business_id", businessId).order("sort_order").order("name");
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const adminCategoriesQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["admin", "categories", businessId],
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await supabase.from("categories").select("*").eq("business_id", businessId).order("sort_order").order("name");
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const adminZonesQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["admin", "zones", businessId],
    queryFn: async (): Promise<Zone[]> => {
      const { data, error } = await supabase.from("delivery_zones").select("*").eq("business_id", businessId).order("sort_order").order("name");
      if (error) throw new Error(error.message);
      return data;
    },
  });

export const adminInvitesQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["admin", "invites", businessId],
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_invites").select("*").eq("business_id", businessId).order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });

export function isReady(dish: Pick<Dish, "ready_until">, now = Date.now()): boolean {
  return dish.ready_until !== null && new Date(dish.ready_until).getTime() > now;
}

/** Throws with a readable message when a write fails. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
