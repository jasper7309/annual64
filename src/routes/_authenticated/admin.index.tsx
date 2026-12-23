import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  Settings,
  UtensilsCrossed,
} from "lucide-react";

import { useAdmin } from "@/components/admin/admin-context";
import { OrderCard } from "@/components/admin/order-card";
import { adminDishesQuery, adminOrdersQuery } from "@/lib/admin-queries";
import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): { show?: "done" } =>
    search["show"] === "done" ? { show: "done" } : {},
  component: OrdersPage,
});

function lagosDateKey(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

function OrdersPage() {
  const { business } = useAdmin();
  const { show } = Route.useSearch();
  const view = show === "done" ? "done" : "active";

  // Fetch both active & recent done orders so KPI metrics are always real and honest
  const activeOrders = useQuery(adminOrdersQuery(business.id, "active"));
  const doneOrders = useQuery(adminOrdersQuery(business.id, "done"));
  const dishes = useQuery(adminDishesQuery(business.id));

  const orders = view === "active" ? activeOrders : doneOrders;

  const stats = useMemo(() => {
    const todayKey = lagosDateKey(new Date());
    const activeList = activeOrders.data ?? [];
    const doneList = doneOrders.data ?? [];

    const todayActive = activeList.filter((o) => lagosDateKey(o.created_at) === todayKey);
    const todayDone = doneList.filter((o) => lagosDateKey(o.created_at) === todayKey);
    const todayDelivered = todayDone.filter((o) => o.status === "delivered");
    const revenueToday = todayDelivered.reduce((sum, o) => sum + o.total, 0);

    return {
      todayCount: todayActive.length + todayDone.length,
      pendingCount: activeList.length,
      completedToday: todayDelivered.length,
      revenueToday,
      loaded: Boolean(activeOrders.data && doneOrders.data),
    };
  }, [activeOrders.data, doneOrders.data]);

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">
            Live Operations
          </p>
          <h1 className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-foreground">
            Orders dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor incoming orders, update statuses, and assign delivery riders.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-border bg-card p-1 shadow-card">
          <Link
            to="/admin"
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors",
              view === "active"
                ? "bg-charcoal text-charcoal-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Live
            {activeOrders.data ? (
              <span className="tabular-nums opacity-80">({activeOrders.data.length})</span>
            ) : null}
          </Link>
          <Link
            to="/admin"
            search={{ show: "done" }}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors",
              view === "done"
                ? "bg-charcoal text-charcoal-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Finished
          </Link>
        </div>
      </div>

      {/* Real KPI Summary Cards (computed strictly from Supabase order rows) */}
      <section
        aria-label="Today's summary"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4"
      >
        <MetricCard
          label="Today's orders"
          value={stats.loaded ? String(stats.todayCount) : "—"}
          icon={<ClipboardList className="size-4" aria-hidden="true" />}
          tint="bg-tint-oat"
        />
        <MetricCard
          label="Live / pending"
          value={activeOrders.data ? String(stats.pendingCount) : "—"}
          icon={<Clock className="size-4" aria-hidden="true" />}
          tint="bg-tint-peach"
          highlight={stats.pendingCount > 0}
        />
        <MetricCard
          label="Delivered today"
          value={stats.loaded ? String(stats.completedToday) : "—"}
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
          tint="bg-tint-sage"
        />
        <MetricCard
          label="Revenue today"
          value={stats.loaded ? formatNaira(stats.revenueToday) : "—"}
          icon={<Banknote className="size-4" aria-hidden="true" />}
          tint="bg-card"
        />
      </section>

      {/* Quick Operational Actions */}
      <section className="grid gap-2.5 sm:grid-cols-3">
        <QuickAction
          to="/admin/availability"
          title="Update today's dishes"
          hint="Mark items ready or sold out"
          icon={<CheckSquare className="size-4" aria-hidden="true" />}
        />
        <QuickAction
          to="/admin/menu"
          title="Manage menu"
          hint="Add dishes, photos & prices"
          icon={<UtensilsCrossed className="size-4" aria-hidden="true" />}
        />
        <QuickAction
          to="/admin/settings"
          title="Hours & delivery zones"
          hint="Edit fees, hours & staff"
          icon={<Settings className="size-4" aria-hidden="true" />}
        />
      </section>

      {/* Orders Feed */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
          <h2 className="font-display text-xl font-semibold text-foreground">
            {view === "active" ? "Active orders" : "Recent finished orders"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {view === "active" ? "Oldest first · updates live" : "Last 50 delivered or cancelled"}
          </p>
        </div>

        {orders.isPending ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div key={n} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                <div className="skeleton h-5 w-32 rounded-full" />
                <div className="skeleton mt-4 h-4 w-3/4 rounded-full" />
                <div className="skeleton mt-2 h-4 w-1/2 rounded-full" />
                <div className="skeleton mt-5 h-10 w-full rounded-full" />
              </div>
            ))}
          </div>
        ) : orders.isError ? (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/30 bg-destructive/8 p-6 text-center"
          >
            <p className="text-sm font-semibold text-destructive">
              We couldn't load the orders right now. Checking connection and retrying automatically.
            </p>
          </div>
        ) : orders.data.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint-oat text-muted-foreground">
              <ClipboardList className="size-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
              {view === "active" ? "No active orders right now" : "No finished orders yet"}
            </h3>
            {view === "active" ? (
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
                Keep this tab open — new orders ring and flash at the top automatically.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {orders.data.map((order) => (
              <OrderCard key={order.id} order={order} dishes={dishes.data ?? []} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  tint,
  highlight = false,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tint: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 shadow-card sm:p-5",
        highlight ? "border-primary/40" : "border-border",
        tint,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-muted-foreground">
        <span className="text-xs font-medium">{label}</span>
        <span className={cn(highlight ? "text-primary" : "text-foreground/70")}>{icon}</span>
      </div>
      <p
        className={cn(
          "mt-2 font-sans text-2xl font-bold tracking-tight tabular-nums sm:text-[1.7rem]",
          highlight ? "text-primary" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function QuickAction({
  to,
  title,
  hint,
  icon,
}: {
  to: "/admin/availability" | "/admin/menu" | "/admin/settings";
  title: string;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-card transition-all hover:border-foreground/25 hover:shadow-warm"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint-oat text-foreground transition-colors group-hover:bg-charcoal group-hover:text-charcoal-foreground">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">{hint}</span>
        </span>
      </span>
      <ArrowRight
        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}
