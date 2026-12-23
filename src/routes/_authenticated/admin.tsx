import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import {
  BellRing,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  LogOut,
  Settings,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from "lucide-react";

import { AdminContext, primaryButton, quietButton } from "@/components/admin/admin-context";
import { BrandMark } from "@/components/shop/brand-mark";
import { StatusPill } from "@/components/shop/shop-shell";
import { useAuth, useStaffRole } from "@/hooks/use-auth";
import { useOrderAlert } from "@/hooks/use-order-alert";
import { useShopState } from "@/hooks/use-shop";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { businessQuery } from "@/lib/shop-queries";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Operations dashboard — ANNUAL 64" },
      {
        name: "description",
        content: "Live orders, today's dishes, menu and delivery settings for ANNUAL 64 staff.",
      },
      { property: "og:title", content: "Operations dashboard — ANNUAL 64" },
      {
        property: "og:description",
        content: "Live orders, today's dishes, menu and delivery settings for ANNUAL 64 staff.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

const TABS = [
  { to: "/admin", label: "Orders", icon: ClipboardList, exact: true },
  { to: "/admin/availability", label: "Availability", icon: CheckSquare, exact: false },
  { to: "/admin/menu", label: "Menu", icon: UtensilsCrossed, exact: false },
  { to: "/admin/settings", label: "Settings", icon: Settings, exact: false },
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
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          const orderNumber = (payload.new as { order_number?: unknown }).order_number;
          if (typeof orderNumber === "number") notify(orderNumber);
          refresh("orders");
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `business_id=eq.${businessId}`,
        },
        () => refresh("orders"),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, () =>
        refresh("orders"),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dishes", filter: `business_id=eq.${businessId}` },
        () => refresh("dishes"),
      )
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
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <BrandMark size="md" showText={false} />
        <p className="text-sm text-muted-foreground">Loading operations dashboard…</p>
      </div>
    );
  }

  if (business.isError || role.isError || !business.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="font-display text-2xl font-semibold">We couldn't load the dashboard</h1>
        <p className="text-sm text-muted-foreground">Please check your connection and try again.</p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => void queryClient.invalidateQueries()}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!role.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <BrandMark size="lg" showText={false} />
        <h1 className="font-display text-2xl font-semibold">
          This account isn't on the staff list
        </h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          You're signed in as <strong>{user.email}</strong>. Ask the manager to add this email under
          Settings → Staff, then sign in again.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/" className={quietButton}>
            Back to menu
          </Link>
          <button type="button" className={primaryButton} onClick={() => void handleSignOut()}>
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={{ business: business.data, role: role.data }}>
      <AdminShell
        business={business.data}
        email={user.email}
        role={role.data}
        alert={alert}
        onSignOut={() => void handleSignOut()}
      />
    </AdminContext.Provider>
  );
}

function AdminShell({
  business,
  email,
  role,
  alert,
  onSignOut,
}: {
  business: Tables<"businesses">;
  email: string;
  role: "admin" | "staff";
  alert: ReturnType<typeof useOrderAlert>;
  onSignOut: () => void;
}) {
  const shopState = useShopState(business);

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* ─── Desktop Sidebar ─────────────────────────────── */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-sidebar">
        <div className="border-b border-border/80 px-5 py-5">
          <BrandMark
            name={business.name}
            subtitle={role === "admin" ? "Manager Console" : "Staff Console"}
            size="md"
          />
          <div className="mt-3.5">
            <StatusPill business={business} state={shopState} />
          </div>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 p-3">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                activeOptions={{ exact: tab.exact }}
                className="flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-charcoal data-[status=active]:font-semibold data-[status=active]:text-charcoal-foreground"
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-border/80 p-4">
          <button
            type="button"
            onClick={() => void alert.enableSound().then(alert.testRing)}
            className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <span className="flex items-center gap-2">
              {alert.soundOn ? (
                <Volume2 className="size-4 text-success" aria-hidden="true" />
              ) : (
                <VolumeX className="size-4 text-primary" aria-hidden="true" />
              )}
              Order alarm
            </span>
            <span className={alert.soundOn ? "text-success" : "text-primary"}>
              {alert.soundOn ? "On" : "Enable"}
            </span>
          </button>

          <Link
            to="/"
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            View storefront
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>

          <div className="rounded-xl bg-muted/70 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-foreground">{email}</p>
            <p className="text-[11px] capitalize text-muted-foreground">{role}</p>
          </div>

          <button type="button" onClick={onSignOut} className={quietButton + " w-full"}>
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* ─── Main column ─────────────────────────────────── */}
      <div className="min-w-0 flex-1">
        {/* New order flashing alert banner */}
        {alert.pending.length > 0 ? (
          <div
            role="alert"
            className="animate-new-order sticky top-0 z-40 bg-primary text-primary-foreground shadow-elevated"
          >
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
              <p className="flex items-center gap-3 text-base font-bold sm:text-lg">
                <BellRing className="size-6 shrink-0" aria-hidden="true" />
                {alert.pending.length === 1
                  ? `New order #${alert.pending[0]} received!`
                  : `${alert.pending.length} new orders received!`}
              </p>
              <Link
                to="/admin"
                onClick={alert.acknowledge}
                className="inline-flex h-10 items-center rounded-full bg-background px-5 text-xs font-bold text-foreground shadow-card transition-colors hover:bg-muted sm:text-sm"
              >
                View & stop alarm
              </Link>
            </div>
          </div>
        ) : null}

        {/* Mobile / Tablet header */}
        <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-md lg:hidden">
          <div className="flex h-15 items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark name={business.name} size="sm" />
              <StatusPill business={business} state={shopState} compact />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void alert.enableSound().then(alert.testRing)}
                aria-label={alert.soundOn ? "Order sound alert is on" : "Enable order sound alert"}
                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground"
              >
                {alert.soundOn ? (
                  <Volume2 className="size-4 text-success" aria-hidden="true" />
                ) : (
                  <VolumeX className="size-4 text-primary" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <nav aria-label="Dashboard sections" className="no-scrollbar overflow-x-auto px-4 pb-2.5">
            <ul className="flex items-center gap-1.5">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <li key={tab.to} className="shrink-0">
                    <Link
                      to={tab.to}
                      activeOptions={{ exact: tab.exact }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold whitespace-nowrap text-muted-foreground transition-colors data-[status=active]:border-charcoal data-[status=active]:bg-charcoal data-[status=active]:text-charcoal-foreground"
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {tab.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </header>

        {/* Sound alert strip */}
        {!alert.soundOn ? (
          <div className="border-b border-orange/35 bg-accent/80">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <p className="text-xs font-medium text-foreground sm:text-sm">
                Sound alerts are muted. Enable sound so new orders ring on this device.
              </p>
              <button
                type="button"
                onClick={() => void alert.enableSound().then(alert.testRing)}
                className={primaryButton + " h-9 px-4 text-xs"}
              >
                <Volume2 className="size-3.5" aria-hidden="true" />
                Enable sound
              </button>
            </div>
          </div>
        ) : null}

        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
