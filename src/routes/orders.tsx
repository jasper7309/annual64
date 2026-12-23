import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, ClipboardList, RefreshCw, Sparkles } from "lucide-react";

import { OrderStatusBadge } from "@/components/shop/order-status-badge";
import { AppShell, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { formatNaira, plateCount } from "@/lib/ordering";
import { businessQuery, myOrdersQuery } from "@/lib/shop-queries";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "Orders — ANNUAL 64" },
      {
        name: "description",
        content: "See your ANNUAL 64 orders and follow each one from the kitchen to your door.",
      },
      { property: "og:title", content: "Orders — ANNUAL 64" },
      {
        property: "og:description",
        content: "See your ANNUAL 64 orders and follow each one from the kitchen to your door.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const { session, loading } = useAuth();
  const cart = useCart();
  const business = useQuery(businessQuery);
  const userId = session?.user.id ?? null;
  const orders = useQuery({ ...myOrdersQuery(cart.orders, userId), enabled: !loading });
  const cartCount = plateCount(
    Object.values(cart.items).map((quantity) => ({ quantity })),
  );

  return (
    <AppShell activeTab="orders" cartCount={cartCount} business={business.data}>
      <div className="min-h-screen pb-28 md:pb-14">
        <PageHeader
          title="Orders"
          subtitle="Track active and past deliveries"
          showBack={false}
          wide
        />

        <PageBody wide className="space-y-4">
          {orders.isError ? (
            <div
              role="alert"
              className="rounded-2xl border border-destructive/30 bg-destructive/8 p-5 text-center"
            >
              <p className="text-sm font-semibold text-destructive">
                We couldn't load your orders right now.
              </p>
              <button
                type="button"
                onClick={() => void orders.refetch()}
                className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
            </div>
          ) : orders.data === undefined ? (
            <div role="status" aria-label="Loading your orders" className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-border bg-card p-4 shadow-card"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="skeleton h-5 w-28 rounded-full" />
                    <div className="skeleton h-5 w-20 rounded-full" />
                  </div>
                  <div className="skeleton mt-3 h-4 w-3/4 rounded-full" />
                  <div className="skeleton mt-2.5 h-4 w-1/3 rounded-full" />
                </div>
              ))}
            </div>
          ) : orders.data.length === 0 ? (
            <div className="animate-fade-up rounded-3xl border border-dashed border-border bg-card/70 px-6 py-20 text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-tint-oat text-muted-foreground">
                <ClipboardList className="size-7" aria-hidden="true" />
              </div>
              <h2 className="mt-5 font-display text-2xl font-semibold text-foreground">
                No orders yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Once you place an order, it appears right here so you can follow it from our kitchen to your door.
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-charcoal px-7 text-sm font-semibold text-charcoal-foreground shadow-card transition-colors hover:bg-primary"
              >
                Browse menu
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {orders.data.map((order) => (
                <li key={order.tracking_token}>
                  <Link
                    to="/order/$token"
                    params={{ token: order.tracking_token }}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-card transition-all hover:border-foreground/25 hover:shadow-warm sm:p-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="font-display text-lg font-semibold text-foreground">
                          Order #{order.order_number}
                        </p>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="mt-1.5 truncate text-sm text-muted-foreground">
                        {order.summary}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span className="text-sm font-bold text-foreground tabular-nums">
                          {formatNaira(order.total)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Date(order.created_at).toLocaleString("en-NG", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </p>
                    </div>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-charcoal group-hover:text-charcoal-foreground">
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {!loading && !session ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-tint-oat/70 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-foreground/85 sm:text-sm">
                  Showing orders from this device. Sign in to sync your order history anywhere.
                </p>
              </div>
              <Link
                to="/auth"
                search={{ from: "account" }}
                className="inline-flex h-9 shrink-0 items-center rounded-full bg-charcoal px-4 text-xs font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
              >
                Sign in
              </Link>
            </div>
          ) : null}
        </PageBody>
      </div>
    </AppShell>
  );
}
