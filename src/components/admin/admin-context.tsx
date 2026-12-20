import { createContext, useContext } from "react";

import type { Tables } from "@/integrations/supabase/types";
import type { StaffRole } from "@/hooks/use-auth";

export interface AdminContextValue {
  business: Tables<"businesses">;
  role: StaffRole;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin must be used inside the staff dashboard");
  return value;
}

export const fieldClass =
  "h-11 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-60";
export const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60";
export const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60";
