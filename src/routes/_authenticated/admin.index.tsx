import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useAdmin } from "@/components/admin/admin-context";
import { OrderCard } from "@/components/admin/order-card";
import { adminDishesQuery, adminOrdersQuery } from "@/lib/admin-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): { show?: "done" } => (search["show"] === "done" ? { show: "done" } : {}),
  component: OrdersPage,
});

function OrdersPage() {
  const { business } = useAdmin();
  const { show } = Route.useSearch();
  const view = show === "done" ? "done" : "active";
  const orders = useQuery(adminOrdersQuery(business.id, view));
  const dishes = useQuery(adminDishesQuery(business.id));
  const tab = "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Orders</h1>
        <div className="flex gap-1 rounded-full bg-muted p-1">
          <Link to="/admin" className={cn(tab, view === "active" && "bg-background shadow-xs")}>
            Live{view === "active" && orders.data ? ` (${orders.data.length})` : ""}
          </Link>
          <Link to="/admin" search={{ show: "done" }} className={cn(tab, view === "done" && "bg-background shadow-xs")}>
            Finished
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {view === "active" ? "New orders appear here by themselves, oldest first." : "The last 50 delivered or cancelled orders."}
      </p>

      <div className="mt-4 space-y-4">
        {orders.isPending ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading orders…</p>
        ) : orders.isError ? (
          <p role="alert" className="py-10 text-center text-sm font-semibold text-destructive">
            We couldn't load the orders. Check the connection — this page retries by itself.
          </p>
        ) : orders.data.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <h2 className="text-lg font-bold">{view === "active" ? "No live orders right now" : "No finished orders yet"}</h2>
            {view === "active" ? (
              <p className="mt-1 text-sm text-muted-foreground">Keep this page open. A new order rings and flashes at the top.</p>
            ) : null}
          </div>
        ) : (
          orders.data.map((order) => <OrderCard key={order.id} order={order} dishes={dishes.data ?? []} />)
        )}
      </div>
    </div>
  );
}
