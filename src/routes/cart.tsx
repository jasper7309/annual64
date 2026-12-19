import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";

import { OrderSummary, ZoneSelect } from "@/components/shop/order-summary";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { ClosedNotice, LoadFailed, PageBody, PageHeader, WhatsAppButton } from "@/components/shop/shop-shell";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, formatNaira } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/cart")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Your cart — ANNUAL 64" },
      { name: "description", content: "Review your plates, delivery fee and total before checkout." },
      { property: "og:title", content: "Your cart — ANNUAL 64" },
      { property: "og:description", content: "Review your plates, delivery fee and total before checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
  errorComponent: CartError,
  notFoundComponent: () => <LoadFailed onRetry={() => window.location.reload()} />,
});

function CartError({ reset }: ErrorComponentProps) {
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

function CartPage() {
  const { business, menu, zones } = useShopData(Route.useLoaderData());
  const state = useShopState(business);
  const cart = useCart();

  const ready = new Map(menu.dishes.map((d) => [d.id, d]));
  const ids = Object.keys(cart.items);
  const lines = ids.flatMap((id) => {
    const dish = ready.get(id);
    return dish ? [{ ...dish, quantity: cart.items[id] ?? 0 }] : [];
  });
  const goneCount = ids.length - lines.length;
  const subtotal = cartSubtotal(lines);
  const zone = zones.find((z) => z.id === cart.zoneId) ?? null;
  const closed = state !== null && state !== "open";

  return (
    <div className="min-h-screen bg-background pb-28">
      <PageHeader title="Your cart" />
      <PageBody className="space-y-5">
        <ClosedNotice business={business} state={state} />

        {goneCount > 0 ? (
          <div role="status" className="rounded-2xl border border-orange bg-accent p-4 text-sm">
            <p className="font-semibold">
              {goneCount === 1 ? "One dish in your cart is" : `${goneCount} dishes in your cart are`} no longer
              available today.
            </p>
            <button
              type="button"
              onClick={() => cart.keepOnly(new Set(lines.map((l) => l.id)))}
              className="mt-2 font-semibold text-primary underline underline-offset-4"
            >
              Remove from cart
            </button>
          </div>
        ) : null}

        {lines.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <h2 className="text-xl font-bold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-muted-foreground">Pick a dish from today's menu to get started.</p>
            <Link
              to="/"
              className="mt-5 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground"
            >
              See the menu
            </Link>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
              {lines.map((line) => (
                <li key={line.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-3">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {line.photo_url ? (
                      <img src={line.photo_url} alt="" width={64} height={64} className="size-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm leading-snug font-semibold">{line.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatNaira(line.price)} per plate · {line.quantity} {line.quantity === 1 ? "plate" : "plates"}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <QuantityStepper
                          quantity={line.quantity}
                          onChange={(q) => cart.setQuantity(line.id, q)}
                          label={line.name}
                        />
                        <button
                          type="button"
                          onClick={() => cart.setQuantity(line.id, 0)}
                          aria-label={`Remove ${line.name}`}
                          className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="font-bold tabular-nums">{formatNaira(line.price * line.quantity)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div>
              <label htmlFor="zone" className="mb-1.5 block text-sm font-semibold">
                Delivery zone
              </label>
              <ZoneSelect zones={zones} value={zone?.id ?? null} onChange={cart.setZone} baseFee={business.base_delivery_fee} />
            </div>

            <OrderSummary subtotal={subtotal} baseFee={business.base_delivery_fee} zone={zone} />
          </>
        )}
      </PageBody>

      <WhatsAppButton business={business} raised={lines.length > 0} />

      {lines.length > 0 ? (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background px-4 pt-3 shadow-bar">
          <div className="mx-auto max-w-2xl">
            {closed || goneCount > 0 ? (
              <p className="flex h-14 items-center justify-center rounded-full bg-muted px-4 text-center text-sm font-semibold text-muted-foreground">
                {closed ? "Closed — ordering is paused" : "Remove unavailable dishes to continue"}
              </p>
            ) : (
              <Link
                to="/checkout"
                className="flex h-14 items-center justify-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Continue to checkout
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
