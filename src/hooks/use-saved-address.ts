import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { parseSavedAddress, type SavedAddress } from "@/lib/ordering";

const KEY = "annual64.address.v1";
let cached: SavedAddress | null | undefined;
const listeners = new Set<() => void>();

function readLocal(): SavedAddress | null {
  if (cached !== undefined) return cached;
  try {
    const raw = window.localStorage.getItem(KEY);
    cached = raw ? parseSavedAddress(JSON.parse(raw)) : null;
  } catch {
    cached = null;
  }
  return cached;
}

function writeLocal(next: SavedAddress | null) {
  cached = next;
  try {
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Keep it in memory when storage is unavailable.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The customer's saved delivery address. It is always remembered on this phone;
 * signed-in customers also keep it on their account so it follows them to other phones.
 */
export function useSavedAddress() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const local = useSyncExternalStore(subscribe, readLocal, () => null);

  const remote = useQuery({
    queryKey: ["customer", "profile", userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<SavedAddress | null> => {
      const { data, error } = await supabase
        .from("customer_profiles")
        .select("name, phone, zone_id, address, landmark")
        .eq("user_id", userId ?? "")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data
        ? parseSavedAddress({ name: data.name, phone: data.phone, zoneId: data.zone_id, address: data.address, landmark: data.landmark })
        : null;
    },
  });

  // The account's address is the one this phone remembers too.
  useEffect(() => {
    if (remote.data) writeLocal(remote.data);
  }, [remote.data]);

  const save = useCallback(
    async (address: SavedAddress) => {
      writeLocal(address);
      if (!userId) return;
      const { error } = await supabase.from("customer_profiles").upsert({
        user_id: userId,
        name: address.name,
        phone: address.phone,
        zone_id: address.zoneId,
        address: address.address,
        landmark: address.landmark,
      });
      if (error) throw new Error(error.message);
      queryClient.setQueryData(["customer", "profile", userId], address);
    },
    [queryClient, userId],
  );

  return { address: remote.data ?? local, save };
}
