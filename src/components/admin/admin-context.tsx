import { createContext, useContext } from "react";

import type { StaffRole } from "@/hooks/use-auth";
import type { Tables } from "@/integrations/supabase/types";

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
  "h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground transition-colors hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none disabled:opacity-60";

export const primaryButton =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-4.5 text-xs font-semibold text-primary-foreground shadow-card transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";

export const charcoalButton =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-charcoal px-4.5 text-xs font-semibold text-charcoal-foreground shadow-card transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";

export const quietButton =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";
