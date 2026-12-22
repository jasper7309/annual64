import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { PageBody, PageHeader } from "@/components/shop/shop-shell";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { formatNaira, STATUS_LABEL, type OrderStatus } from "@/lib/ordering";
import { myOrdersQuery } from "@/lib/shop-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "My Orders — ANNUAL 64" },
      { name: "description", content: "See your ANNUAL 64 orders and follow each one from the kitchen to your door." },
      { property: "og:title", content: "My Orders — ANNUAL 64" },
      { property: "og:description", content: "See your ANNUAL 64 orders and follow each one from the kitchen to your door." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrdersPage,
});

const STATUS_STYLE: Record<OrderStatus, string> = {
  received: "bg-orange text-orange-foreground",
  confirmed: "bg-orange text-orange-foreground",
  out_for_delivery: "bg-orange text-orange-foreground",
  delivered: "bg-success text-success-foreground",
  cancelled: "bg-muted text-muted-foreground",
};

function OrdersPage() {
  const { session, loading } = useAuth();
  const cart = useCart();
  const userId = session?.user.id ?? null;
  const orders = useQuery({ ...myOrdersQuery(cart.orders, userId), enabled: !loading });

  return (
    <div className="min-h-screen bg-background pb-10">
      <PageHeader title="My Orders" showOrders={false} />
      <PageBody className="space-y-4">
        {orders.isError ? (
          <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/8 p-4 text-sm">
            <p className="font-semibold text-destructive">We couldn't load your orders.</p>
            <button
              type="button"
              onClick={() => void orders.refetch()}
              className="mt-3 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </button>
          </div>
        ) : orders.data === undefined ? (
          <p role="status" className="py-14 text-center text-sm text-muted-foreground">
            Loading your orders…
          </p>
        ) : orders.data.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <h2 className="text-xl font-bold">No orders yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              When you order, it shows here so you can follow it to your door.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground"
            >
              See the menu
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.data.map((order) => (
              <li key={order.tracking_token}>
                <Link
                  to="/order/$token"
                  params={{ token: order.tracking_token }}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-orange"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold">Order #{order.order_number}</p>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_STYLE[order.status])}>
                        {STATUS_LABEL[order.status]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-muted-foreground">{order.summary}</p>
                    <p className="mt-1 text-sm">
                      <span className="font-semibold tabular-nums">{formatNaira(order.total)}</span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {new Date(order.created_at).toLocaleString("en-NG", {
                          day: "numeric",
                          month: "short",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {!loading && !session ? (
          <p className="rounded-2xl bg-accent p-4 text-sm">
            These are the orders placed from this phone.{" "}
            <Link to="/auth" search={{ from: "account" }} className="font-semibold text-primary underline underline-offset-4">
              Sign in
            </Link>{" "}
            to see your orders on any phone.
          </p>
        ) : null}
      </PageBody>
    </div>
  );
}
