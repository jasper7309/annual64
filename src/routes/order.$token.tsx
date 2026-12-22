import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Bike, Check, CircleCheck, Phone, X } from "lucide-react";

import { LoadFailed, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira, STATUS_LABEL, whatsappLink, toWhatsAppNumber, type OrderStatus } from "@/lib/ordering";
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
      { title: loaderData ? `Order #${loaderData.order_number} — ANNUAL 64` : "Order status — ANNUAL 64" },
      { name: "description", content: "Follow your ANNUAL 64 order from the kitchen to your door." },
      { property: "og:title", content: "Order status — ANNUAL 64" },
      { property: "og:description", content: "Follow your ANNUAL 64 order from the kitchen to your door." },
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
      <PageHeader title="Order status" />
      <PageBody>
        <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <h2 className="text-xl font-bold">We can't find that order</h2>
          <p className="mt-2 text-sm text-muted-foreground">Please check the link, or start a new order.</p>
          <Link
            to="/"
            className="mt-5 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground"
          >
            See the menu
          </Link>
        </div>
      </PageBody>
    </div>
  );
}

const STEPS: ReadonlyArray<{ status: OrderStatus; hint: string }> = [
  { status: "received", hint: "We have your order." },
  { status: "confirmed", hint: "The kitchen is preparing it." },
  { status: "out_for_delivery", hint: "Your rider is on the way." },
  { status: "delivered", hint: "Enjoy your meal!" },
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

  return (
    <div className="min-h-screen bg-background pb-10">
      <PageHeader title={`Order #${order.order_number}`} backTo="/orders" showOrders={false} />
      <PageBody className="space-y-5">
        {order.status === "received" ? (
          <div role="status" className="rounded-2xl border-2 border-success/40 bg-success/8 p-4">
            <p className="flex items-start gap-2 font-semibold">
              <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
              Order received. The kitchen will call you shortly to confirm availability.
            </p>
          </div>
        ) : null}

        <section aria-labelledby="status-heading" className="rounded-2xl border border-border bg-card p-4">
          <h2 id="status-heading" className="text-lg font-bold">
            Order status
          </h2>
          {cancelled ? (
            <div className="mt-3 flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <X className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-bold text-primary">{STATUS_LABEL.cancelled}</p>
                <p className="text-sm text-muted-foreground">
                  This order was cancelled. Call or message us if you have any questions.
                </p>
              </div>
            </div>
          ) : (
            <ol className="mt-4">
              {STEPS.map((step, index) => {
                const done = index < currentIndex;
                const current = index === currentIndex;
                return (
                  <li key={step.status} className="relative flex gap-3 pb-5 last:pb-0" aria-current={current ? "step" : undefined}>
                    {index < STEPS.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={cn("absolute top-9 left-[17px] h-[calc(100%-2.25rem)] w-0.5", done ? "bg-success" : "bg-border")}
                      />
                    ) : null}
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                        done && "border-success bg-success text-success-foreground",
                        current && "border-orange bg-orange text-orange-foreground",
                        !done && !current && "border-border text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="size-5" aria-hidden="true" /> : index + 1}
                    </span>
                    <div className="pt-1">
                      <p className={cn("font-semibold", !done && !current && "text-muted-foreground")}>
                        {STATUS_LABEL[step.status]}
                      </p>
                      {current ? <p className="text-sm text-muted-foreground">{step.hint}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {order.rider_name && !cancelled ? (
          <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex min-w-0 items-center gap-3">
              <Bike className="size-6 shrink-0 text-orange" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Your rider</p>
                <p className="truncate font-semibold">{order.rider_name}</p>
              </div>
            </div>
            {order.rider_phone ? (
              <a
                href={`tel:${order.rider_phone}`}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call rider
              </a>
            ) : null}
          </section>
        ) : null}

        <section aria-labelledby="items-heading" className="rounded-2xl border border-border bg-card p-4">
          <h2 id="items-heading" className="text-lg font-bold">
            Your order
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {order.items.map((item, index) => (
              <li key={`${item.dish_name}-${index}`} className="flex justify-between gap-4">
                <span className="min-w-0">
                  {item.quantity} × {item.dish_name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatNaira(item.unit_price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="font-semibold tabular-nums">{formatNaira(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Delivery fee ({order.zone_name})</dt>
              <dd className="font-semibold tabular-nums">{formatNaira(order.delivery_fee)}</dd>
            </div>
            <div className="flex justify-between pt-1 text-base">
              <dt className="font-bold">Total to pay on delivery</dt>
              <dd className="font-bold text-primary tabular-nums">{formatNaira(order.total)}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 text-sm">
          <h2 className="text-lg font-bold">Delivering to</h2>
          <p className="mt-2 font-semibold">{order.customer_name}</p>
          <p className="text-muted-foreground">
            {order.address}, {order.zone_name}
          </p>
          <p className="text-muted-foreground">Landmark: {order.landmark}</p>
        </section>

        <p className="text-center text-xs text-muted-foreground">
          This page updates by itself. Tap My Orders on the menu any time to come back to it.
        </p>
        {toWhatsAppNumber(order.whatsapp_number) ? (
          <p className="text-center text-sm">
            <a
              href={whatsappLink(order.whatsapp_number, `Hello, I'm asking about order #${order.order_number}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary underline underline-offset-4"
            >
              Message us on WhatsApp about this order
            </a>
          </p>
        ) : null}
      </PageBody>
    </div>
  );
}
