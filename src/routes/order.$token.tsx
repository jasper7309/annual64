import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Bike,
  Check,
  ChefHat,
  CircleCheck,
  Clock,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  XCircle,
} from "lucide-react";

import { OrderStatusBadge } from "@/components/shop/order-status-badge";
import { LoadFailed, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { supabase } from "@/integrations/supabase/client";
import {
  formatNaira,
  STATUS_LABEL,
  toWhatsAppNumber,
  whatsappLink,
  type OrderStatus,
} from "@/lib/ordering";
import { orderQuery } from "@/lib/shop-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/order/$token")({
  loader: async ({ context, params }) => {
    const order = await context.queryClient.fetchQuery(orderQuery(params.token));
    if (!order) throw notFound();
    return order;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `Order #${loaderData.order_number} — ANNUAL 64`
          : "Order status — ANNUAL 64",
      },
      {
        name: "description",
        content: "Follow your ANNUAL 64 order from the kitchen to your door.",
      },
      { property: "og:title", content: "Order status — ANNUAL 64" },
      {
        property: "og:description",
        content: "Follow your ANNUAL 64 order from the kitchen to your door.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
  errorComponent: OrderError,
  notFoundComponent: OrderMissing,
});

function OrderError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <LoadFailed
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

function OrderMissing() {
  return (
    <div className="min-h-screen bg-background">
      <PageHeader title="Order tracking" />
      <PageBody>
        <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-20 text-center">
          <h2 className="font-display text-2xl font-semibold text-foreground">
            We can't find that order
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please double-check the link, or start a new order from today's menu.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-charcoal px-7 text-sm font-semibold text-charcoal-foreground hover:bg-primary"
          >
            Browse the menu
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </PageBody>
    </div>
  );
}

const STEPS: ReadonlyArray<{
  status: OrderStatus;
  hint: string;
  icon: typeof Clock;
}> = [
  {
    status: "received",
    hint: "Order received — the kitchen will call shortly to confirm.",
    icon: Clock,
  },
  { status: "confirmed", hint: "Your meal is being prepared fresh in our kitchen.", icon: ChefHat },
  {
    status: "out_for_delivery",
    hint: "Your rider has picked up your order and is on the way.",
    icon: Bike,
  },
  { status: "delivered", hint: "Delivered to your door. Enjoy your meal!", icon: PackageCheck },
];

function OrderPage() {
  const { token } = Route.useParams();
  const loaded = Route.useLoaderData();
  const queryClient = useQueryClient();
  const order = useQuery({ ...orderQuery(token), initialData: loaded }).data ?? loaded;

  useEffect(() => {
    const channel = supabase
      .channel(`order:${token}`)
      .on("broadcast", { event: "changed" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["order", token] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, token]);

  const cancelled = order.status === "cancelled";
  const currentIndex = STEPS.findIndex((s) => s.status === order.status);
  const placedAt = new Date(order.created_at).toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const hasWhatsApp = Boolean(toWhatsAppNumber(order.whatsapp_number));

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        title={`Order #${order.order_number}`}
        subtitle={`Placed ${placedAt}`}
        backTo="/orders"
        showOrders={false}
        right={<OrderStatusBadge status={order.status} />}
      />

      <PageBody className="space-y-5">
        {/* Top confirmation / status hero card */}
        {cancelled ? (
          <section className="rounded-3xl border border-destructive/25 bg-card p-6 shadow-card">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <XCircle className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  Order cancelled
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  This order was cancelled. Message us on WhatsApp if you have any questions or
                  would like to place a new order.
                </p>
              </div>
            </div>
          </section>
        ) : order.status === "received" ? (
          <div
            role="status"
            className="animate-fade-up flex items-start gap-3.5 rounded-2xl border border-success/25 bg-success/8 p-4"
          >
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">We received your order!</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                The kitchen will call you shortly to confirm availability and dispatch.
              </p>
            </div>
          </div>
        ) : order.status === "delivered" ? (
          <div
            role="status"
            className="animate-fade-up flex items-start gap-3.5 rounded-2xl border border-success/25 bg-success/8 p-4"
          >
            <PackageCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Order delivered — enjoy your meal!
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Thank you for ordering from {order.business_name}.
              </p>
            </div>
          </div>
        ) : null}

        {/* Order Progress Timeline */}
        {!cancelled ? (
          <section
            aria-labelledby="status-heading"
            className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between gap-2">
              <h2
                id="status-heading"
                className="font-display text-xl font-semibold text-foreground"
              >
                Order progress
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span
                  className="size-1.5 rounded-full bg-success animate-subtle-pulse"
                  aria-hidden="true"
                />
                Live updates
              </span>
            </div>

            <ol className="space-y-0">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                const done = index < currentIndex;
                const current = index === currentIndex;
                const isLast = index === STEPS.length - 1;
                return (
                  <li
                    key={step.status}
                    className="relative flex gap-4 pb-6 last:pb-0"
                    aria-current={current ? "step" : undefined}
                  >
                    {!isLast ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute top-10 left-[19px] h-[calc(100%-2.5rem)] w-0.5 rounded-full",
                          done ? "bg-success" : "bg-border",
                        )}
                      />
                    ) : null}

                    <span
                      className={cn(
                        "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        done && "border-success bg-success text-success-foreground",
                        current && "border-primary bg-primary text-primary-foreground shadow-card",
                        !done && !current && "border-border bg-background text-muted-foreground/60",
                      )}
                    >
                      {done ? (
                        <Check className="size-4.5" aria-hidden="true" />
                      ) : (
                        <Icon className="size-4.5" aria-hidden="true" />
                      )}
                    </span>

                    <div className="pt-1.5">
                      <p
                        className={cn(
                          "text-sm font-semibold",
                          current && "text-foreground",
                          done && "text-foreground",
                          !done && !current && "text-muted-foreground",
                        )}
                      >
                        {STATUS_LABEL[step.status]}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-xs leading-relaxed",
                          current ? "text-foreground/80 font-medium" : "text-muted-foreground",
                        )}
                      >
                        {current ? step.hint : done ? "Completed" : "Waiting"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}

        {/* Rider card (only shown when assigned by staff) */}
        {order.rider_name && !cancelled ? (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-tint-oat/70 p-5 shadow-card">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-charcoal text-charcoal-foreground">
                <Bike className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">Assigned rider</p>
                <p className="truncate text-base font-bold text-foreground">{order.rider_name}</p>
                {order.rider_phone ? (
                  <p className="text-xs text-muted-foreground tabular-nums">{order.rider_phone}</p>
                ) : null}
              </div>
            </div>
            {order.rider_phone ? (
              <a
                href={`tel:${order.rider_phone}`}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-charcoal px-5 text-sm font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call rider
              </a>
            ) : null}
          </section>
        ) : null}

        {/* Order items + Payment summary */}
        <section
          aria-labelledby="items-heading"
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-tint-oat/35 px-5 py-3.5">
            <h2 id="items-heading" className="font-display text-lg font-semibold text-foreground">
              Ordered items
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground border border-border/80">
              <Banknote className="size-3.5 text-success" aria-hidden="true" />
              Pay on delivery
            </span>
          </div>

          <ul className="divide-y divide-border/70 px-5">
            {order.items.map((item, index) => (
              <li
                key={`${item.dish_name}-${index}`}
                className="flex items-center justify-between gap-4 py-3.5 text-sm"
              >
                <span className="min-w-0 text-foreground">
                  <span className="font-bold tabular-nums">{item.quantity}×</span> {item.dish_name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {formatNaira(item.unit_price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="divide-y divide-border/70 border-t border-border/70 text-sm">
            <div className="flex justify-between gap-4 px-5 py-3">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-semibold tabular-nums text-foreground">
                {formatNaira(order.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-5 py-3">
              <dt className="text-muted-foreground">Delivery fee ({order.zone_name})</dt>
              <dd className="font-semibold tabular-nums text-foreground">
                {formatNaira(order.delivery_fee)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 bg-tint-oat/60 px-5 py-4 text-base">
              <dt className="font-bold text-foreground">Total on delivery</dt>
              <dd className="text-lg font-bold tabular-nums text-primary">
                {formatNaira(order.total)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Delivery Address */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-tint-peach text-primary">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 text-sm">
              <h2 className="font-sans text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Delivering to
              </h2>
              <p className="mt-1 font-bold text-foreground">{order.customer_name}</p>
              <p className="mt-0.5 text-muted-foreground">
                {order.address}, {order.zone_name}
              </p>
              <p className="mt-0.5 text-muted-foreground">Landmark: {order.landmark}</p>
            </div>
          </div>
        </section>

        {/* Contact & Actions */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row">
          {hasWhatsApp ? (
            <a
              href={whatsappLink(
                order.whatsapp_number,
                `Hello ${order.business_name}, I'm asking about order #${order.order_number}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-whatsapp/30 bg-card px-5 text-sm font-semibold text-foreground shadow-card transition-colors hover:border-whatsapp/60"
            >
              <MessageCircle className="size-4 text-whatsapp" aria-hidden="true" />
              Contact restaurant on WhatsApp
            </a>
          ) : null}
          <Link
            to="/"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-charcoal px-5 text-sm font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
          >
            Back to menu
          </Link>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          This page updates automatically. Open{" "}
          <Link
            to="/orders"
            className="font-semibold underline underline-offset-4 hover:text-foreground"
          >
            My Orders
          </Link>{" "}
          anytime to return here.
        </p>
      </PageBody>
    </div>
  );
}
