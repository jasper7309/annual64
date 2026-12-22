import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { BUSINESS_SLUG } from "@/config/business";
import { supabase } from "@/integrations/supabase/client";
import { ORDER_STATUSES } from "@/lib/ordering";

export const businessQuery = queryOptions({
  queryKey: ["business", BUSINESS_SLUG],
  staleTime: 30_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("businesses").select("*").eq("slug", BUSINESS_SLUG).single();
    if (error) throw new Error(error.message);
    return data;
  },
});

/** Categories with only the dishes marked Ready right now. */
export const menuQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["menu", businessId],
    staleTime: 15_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [categories, dishes] = await Promise.all([
        supabase.from("categories").select("id, name, sort_order").eq("business_id", businessId).order("sort_order").order("name"),
        supabase
          .from("dishes")
          .select("id, category_id, name, description, price, photo_url, sort_order")
          .eq("business_id", businessId)
          .gt("ready_until", new Date().toISOString())
          .order("sort_order")
          .order("name"),
      ]);
      if (categories.error) throw new Error(categories.error.message);
      if (dishes.error) throw new Error(dishes.error.message);
      return { categories: categories.data, dishes: dishes.data };
    },
  });

export const zonesQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["zones", businessId],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("delivery_zones")
        .select("id, name, extra_fee")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("sort_order")
        .order("name");
      if (error) throw new Error(error.message);
      return data;
    },
  });

const orderViewSchema = z.object({
  order_number: z.number(),
  status: z.enum(ORDER_STATUSES),
  customer_name: z.string(),
  zone_name: z.string(),
  address: z.string(),
  landmark: z.string(),
  subtotal: z.number(),
  delivery_fee: z.number(),
  total: z.number(),
  rider_name: z.string().nullable(),
  rider_phone: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  business_name: z.string(),
  whatsapp_number: z.string(),
  items: z.array(z.object({ dish_name: z.string(), unit_price: z.number(), quantity: z.number() })),
});
export type OrderView = z.infer<typeof orderViewSchema>;

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A customer's order, readable only through its private tracking link. Null when it does not exist. */
export const orderQuery = (trackingToken: string) =>
  queryOptions({
    queryKey: ["order", trackingToken],
    staleTime: 5_000,
    refetchInterval: 20_000,
    queryFn: async (): Promise<OrderView | null> => {
      if (!UUID_PATTERN.test(trackingToken)) return null;
      const { data, error } = await supabase.rpc("get_order", { _tracking_token: trackingToken });
      if (error) throw new Error(error.message);
      if (data === null) return null;
      return orderViewSchema.parse(data);
    },
  });

const myOrderSchema = z.object({
  tracking_token: z.string(),
  order_number: z.number(),
  status: z.enum(ORDER_STATUSES),
  total: z.number(),
  created_at: z.string(),
  summary: z.string(),
});
export type MyOrder = z.infer<typeof myOrderSchema>;

/** The customer's orders: those placed from this phone plus those on their account, newest first. */
export const myOrdersQuery = (trackingTokens: readonly string[], userId: string | null) =>
  queryOptions({
    queryKey: ["customer", "orders", userId, [...trackingTokens]],
    staleTime: 5_000,
    refetchInterval: 20_000,
    queryFn: async (): Promise<MyOrder[]> => {
      const tokens = trackingTokens.filter((t) => UUID_PATTERN.test(t));
      if (tokens.length === 0 && !userId) return [];
      const { data, error } = await supabase.rpc("my_orders", {
        _business_slug: BUSINESS_SLUG,
        _tracking_tokens: tokens,
      });
      if (error) throw new Error(error.message);
      return z.array(myOrderSchema).parse(data);
    },
  });

/** Everything the customer pages need, fetched once in the route loader. */
export async function loadShop(queryClient: import("@tanstack/react-query").QueryClient) {
  const business = await queryClient.fetchQuery(businessQuery);
  const [menu, zones] = await Promise.all([
    queryClient.fetchQuery(menuQuery(business.id)),
    queryClient.fetchQuery(zonesQuery(business.id)),
  ]);
  return { business, menu, zones };
}
export type ShopData = Awaited<ReturnType<typeof loadShop>>;
