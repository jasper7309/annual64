import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { BellRing, LogOut, Volume2 } from "lucide-react";

import { AdminContext, primaryButton, quietButton } from "@/components/admin/admin-context";
import { useAuth, useStaffRole } from "@/hooks/use-auth";
import { useOrderAlert } from "@/hooks/use-order-alert";
import { supabase } from "@/integrations/supabase/client";
import { businessQuery } from "@/lib/shop-queries";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Staff dashboard — ANNUAL 64" },
      { name: "description", content: "Live orders, today's dishes, menu and delivery settings for ANNUAL 64 staff." },
      { property: "og:title", content: "Staff dashboard — ANNUAL 64" },
      { property: "og:description", content: "Live orders, today's dishes, menu and delivery settings for ANNUAL 64 staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

const TABS = [
  { to: "/admin", label: "Orders", exact: true },
  { to: "/admin/availability", label: "Today's dishes", exact: false },
  { to: "/admin/menu", label: "Menu", exact: false },
  { to: "/admin/settings", label: "Settings", exact: false },
] as const;

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const business = useQuery(businessQuery);
  const role = useStaffRole(business.data?.id);
  const alert = useOrderAlert();
  const businessId = business.data?.id;
  const isStaff = Boolean(role.data);
  const { notify } = alert;

  useEffect(() => {
    if (!businessId || !isStaff) return;
    let timer: number | undefined;
    const pending = new Set<string>();
    const refresh = (key: string) => {
      pending.add(key);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        pending.forEach((k) => void queryClient.invalidateQueries({ queryKey: ["admin", k] }));
        pending.clear();
      }, 300);
    };
    const channel = supabase
      .channel(`staff-${businessId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter: `business_id=eq.${businessId}` }, (payload) => {
        const orderNumber = (payload.new as { order_number?: unknown }).order_number;
        if (typeof orderNumber === "number") notify(orderNumber);
        refresh("orders");
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `business_id=eq.${businessId}` }, () => refresh("orders"))
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, () => refresh("orders"))
      .on("postgres_changes", { event: "*", schema: "public", table: "dishes", filter: `business_id=eq.${businessId}` }, () => refresh("dishes"))
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [businessId, isStaff, notify, queryClient]);

  async function handleSignOut() {
    await signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (business.isPending || (business.data && role.isPending)) {
    return <p className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading the dashboard…</p>;
  }
  if (business.isError || role.isError || !business.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-bold">We couldn't load the dashboard</h1>
        <button type="button" className={primaryButton} onClick={() => void queryClient.invalidateQueries()}>
          Try again
        </button>
      </div>
    );
  }
  if (!role.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-bold">This account isn't on the staff list</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          You're signed in as <strong>{user.email}</strong>. Ask the manager to add this email under Settings → Staff,
          then sign in again.
        </p>
        <button type="button" className={quietButton} onClick={() => void handleSignOut()}>
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ business: business.data, role: role.data }}>
      <div className="min-h-screen bg-background">
        {alert.pending.length > 0 ? (
          <div role="alert" className="animate-new-order sticky top-0 z-40 bg-primary text-primary-foreground">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4">
              <p className="flex items-center gap-3 text-lg font-extrabold">
                <BellRing className="size-7" aria-hidden="true" />
                {alert.pending.length === 1 ? `NEW ORDER #${alert.pending[0]}` : `${alert.pending.length} NEW ORDERS`}
              </p>
              <Link
                to="/admin"
                onClick={alert.acknowledge}
                className="inline-flex h-12 items-center rounded-xl bg-background px-5 text-base font-bold text-foreground"
              >
                View and stop alarm
              </Link>
            </div>
          </div>
        ) : null}

        <header className="border-b border-border">
          <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-bold text-primary">{business.data.name}</p>
              <p className="truncate text-xs text-muted-foreground">Staff dashboard · {user.email}</p>
            </div>
            <button type="button" onClick={() => void handleSignOut()} className={quietButton}>
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
          <nav aria-label="Dashboard sections" className="mx-auto max-w-3xl overflow-x-auto px-4">
            <ul className="flex gap-1">
              {TABS.map((tab) => (
                <li key={tab.to} className="shrink-0">
                  <Link
                    to={tab.to}
                    activeOptions={{ exact: tab.exact }}
                    className="inline-flex h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground data-[status=active]:border-orange data-[status=active]:text-foreground"
                  >
                    {tab.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        {!alert.soundOn ? (
          <div className="border-b border-orange bg-accent">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-semibold">Sound is off. Turn it on so new orders ring loudly on this device.</p>
              <button type="button" onClick={() => void alert.enableSound().then(alert.testRing)} className={primaryButton}>
                <Volume2 className="size-4" aria-hidden="true" />
                Turn on sound
              </button>
            </div>
          </div>
        ) : null}

        <main className="mx-auto max-w-3xl px-4 py-5">
          <Outlet />
        </main>
      </div>
    </AdminContext.Provider>
  );
}
