import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { businessQuery, menuQuery, zonesQuery, type ShopData } from "@/lib/shop-queries";

import { supabase } from "@/integrations/supabase/client";
import { shopStateAt, type OpeningHours, type ShopState } from "@/lib/ordering";

/** Open or closed right now; null until the page is running in the browser. */
export function useShopState(hours: OpeningHours): ShopState | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(timer);
  }, []);
  return now ? shopStateAt(hours, now) : null;
}

/** Keeps the menu, zones and shop details fresh the moment staff change them. */
export function useShopLiveUpdates(businessId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const pending = new Set<string>();
    let timer: number | undefined;
    const refresh = (key: string) => {
      pending.add(key);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        pending.forEach((k) => void queryClient.invalidateQueries({ queryKey: [k] }));
        pending.clear();
      }, 250);
    };
    const channel = supabase
      .channel(`shop-${businessId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dishes", filter: `business_id=eq.${businessId}` }, () => refresh("menu"))
      .on("postgres_changes", { event: "*", schema: "public", table: "categories", filter: `business_id=eq.${businessId}` }, () => refresh("menu"))
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_zones", filter: `business_id=eq.${businessId}` }, () => refresh("zones"))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "businesses", filter: `id=eq.${businessId}` }, () => refresh("business"))
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [businessId, queryClient]);
}


/** Loader data kept live: it refreshes when staff change the menu, zones or shop details. */
export function useShopData(loaded: ShopData): ShopData {
  const business = useQuery({ ...businessQuery, initialData: loaded.business }).data;
  const menu = useQuery({ ...menuQuery(business.id), initialData: loaded.menu }).data;
  const zones = useQuery({ ...zonesQuery(business.id), initialData: loaded.zones }).data;
  useShopLiveUpdates(business.id);
  return { business, menu, zones };
}
