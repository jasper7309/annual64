import { useState } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  MapPin,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";

import { OrderSummary } from "@/components/shop/order-summary";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import {
  ClosedNotice,
  LoadFailed,
  PageBody,
  PageHeader,
} from "@/components/shop/shop-shell";
import { ZonePickerSheet } from "@/components/shop/zone-picker-sheet";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, formatNaira, plateCount } from "@/lib/ordering";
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
  const [zoneSheetOpen, setZoneSheetOpen] = useState(false);

  const ready = new Map(menu.dishes.map((d) => [d.id, d]));
  const ids = Object.keys(cart.items);
  const lines = ids.flatMap((id) => {
    const dish = ready.get(id);
    return dish ? [{ ...dish, quantity: cart.items[id] ?? 0 }] : [];
  });
  const goneCount = ids.length - lines.length;
  const plates = plateCount(lines);
  const subtotal = cartSubtotal(lines);
  const zone = zones.find((z) => z.id === cart.zoneId) ?? null;
  const closed = state !== null && state !== "open";
  const grandTotal = subtotal + (zone ? business.base_delivery_fee + zone.extra_fee : 0);

  return (
    <div className="min-h-screen bg-background pb-32 lg:pb-14">
      <PageHeader
        title="Cart"
        subtitle={plates > 0 ? `${plates} ${plates === 1 ? "plate" : "plates"}` : undefined}
        showOrders={false}
        wide
      />

      <PageBody wide className="space-y-4">
        <ClosedNotice business={business} state={state} />

        {/* Unavailable dishes warning */}
        {goneCount > 0 ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange/40 bg-orange/10 p-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                {goneCount === 1
                  ? "One dish in your cart is"
                  : `${goneCount} dishes in your cart are`}{" "}
                no longer available today.
              </p>
            </div>
            <button
              type="button"
              onClick={() => cart.keepOnly(new Set(lines.map((l) => l.id)))}
              className="inline-flex h-9 cursor-pointer items-center rounded-full bg-charcoal px-4 text-xs font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
            >
              Remove unavailable
            </button>
          </div>
        ) : null}

        {/* Empty state */}
        {lines.length === 0 ? (
          <div className="animate-fade-up rounded-3xl border border-dashed border-border bg-card/70 px-6 py-20 text-center">
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-tint-oat text-muted-foreground">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold text-foreground">
              Your cart is empty
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Add freshly prepared meals from the menu to start your order.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-charcoal px-7 text-sm font-semibold text-charcoal-foreground shadow-card transition-colors hover:bg-primary"
            >
              Explore menu
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
            {/* Left: delivery zone chip + cart items */}
            <section aria-label="Cart items" className="space-y-3">
              {/* Native-style tappable delivery area pill */}
              <button
                type="button"
                onClick={() => setZoneSheetOpen(true)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left shadow-card transition-colors hover:border-foreground/25"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint-peach text-primary">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      Delivery area
                    </span>
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {zone
                        ? `${zone.name} · ${formatNaira(business.base_delivery_fee + zone.extra_fee)}`
                        : "Select your delivery zone"}
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>

              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                {lines.map((line) => (
                  <li
                    key={line.id}
                    className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-3.5 p-4 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-4"
                  >
                    <div className="aspect-square overflow-hidden rounded-xl bg-tint-peach">
                      {line.photo_url ? (
                        <img
                          src={line.photo_url}
                          alt={line.name}
                          width={88}
                          height={88}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center">
                          <UtensilsCrossed
                            className="size-6 text-muted-foreground/30"
                            aria-hidden="true"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex min-w-0 flex-col justify-between gap-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="font-sans text-sm font-semibold leading-snug text-foreground sm:text-base">
                            {line.name}
                          </h2>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {formatNaira(line.price)} each
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => cart.setQuantity(line.id, 0)}
                          aria-label={`Remove ${line.name}`}
                          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <QuantityStepper
                          quantity={line.quantity}
                          onChange={(q) => cart.setQuantity(line.id, q)}
                          label={line.name}
                          size="sm"
                          variant="subtle"
                        />
                        <p className="text-sm font-bold tabular-nums text-foreground sm:text-base">
                          {formatNaira(line.price * line.quantity)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <Link
                to="/"
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Add more items
              </Link>
            </section>

            {/* Right: order summary */}
            <aside className="space-y-4 lg:sticky lg:top-20">
              <OrderSummary
                subtotal={subtotal}
                baseFee={business.base_delivery_fee}
                zone={zone}
              />

              {/* Desktop Checkout Button */}
              <div className="hidden lg:block">
                {closed ? (
                  <p className="flex h-13 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                    Closed — ordering is paused
                  </p>
                ) : goneCount > 0 ? (
                  <p className="flex h-13 items-center justify-center rounded-full bg-muted px-4 text-center text-sm font-semibold text-muted-foreground">
                    Remove unavailable dishes first
                  </p>
                ) : (
                  <Link
                    to="/checkout"
                    className="flex h-13 w-full items-center justify-between rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-elevated transition-all hover:bg-primary/90 active:scale-[0.98]"
                  >
                    <span>Checkout</span>
                    <span className="flex items-center gap-1.5 font-bold tabular-nums">
                      {formatNaira(grandTotal)}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </Link>
                )}
              </div>
            </aside>
          </div>
        )}
      </PageBody>

      {/* Mobile sticky checkout CTA */}
      {lines.length > 0 ? (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/95 px-4 pt-3 shadow-bar backdrop-blur-md lg:hidden">
          <div className="mx-auto max-w-3xl">
            {closed ? (
              <p className="flex h-13 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                Closed — ordering is paused
              </p>
            ) : goneCount > 0 ? (
              <p className="flex h-13 items-center justify-center rounded-full bg-muted px-4 text-center text-sm font-semibold text-muted-foreground">
                Remove unavailable dishes to continue
              </p>
            ) : (
              <Link
                to="/checkout"
                className="flex h-13 items-center justify-between rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-elevated transition-all hover:bg-primary/90 active:scale-[0.98]"
              >
                <span>Go to checkout</span>
                <span className="flex items-center gap-1.5 font-bold tabular-nums">
                  {formatNaira(grandTotal)}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </Link>
            )}
          </div>
        </div>
      ) : null}

      <ZonePickerSheet
        open={zoneSheetOpen}
        onOpenChange={setZoneSheetOpen}
        zones={zones}
        baseFee={business.base_delivery_fee}
        selectedId={zone?.id ?? null}
        onSelect={cart.setZone}
      />
    </div>
  );
}
