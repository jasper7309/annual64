import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ClipboardList, ShoppingBag, UserRound, UtensilsCrossed } from "lucide-react";

import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { ClosedNotice, LoadFailed, StatusPill, WhatsAppButton } from "@/components/shop/shop-shell";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, formatNaira, plateCount } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "ANNUAL 64 — Order food in Ibeju Lekki, Lagos" },
      {
        name: "description",
        content:
          "Today's menu from ANNUAL 64 Restaurant & Bakery in Ibeju Lekki. Order online, pay on delivery.",
      },
      { property: "og:title", content: "ANNUAL 64 — Order food in Ibeju Lekki, Lagos" },
      {
        property: "og:description",
        content: "Today's menu from ANNUAL 64 Restaurant & Bakery. Order online, pay on delivery.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MenuPage,
  errorComponent: MenuError,
  notFoundComponent: () => <LoadFailed onRetry={() => window.location.reload()} />,
});

function MenuError({ reset }: ErrorComponentProps) {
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

function MenuPage() {
  const { business, menu } = useShopData(Route.useLoaderData());
  const state = useShopState(business);
  const cart = useCart();
  const closed = state !== null && state !== "open";

  const lines = menu.dishes
    .filter((d) => (cart.items[d.id] ?? 0) > 0)
    .map((d) => ({ price: d.price, quantity: cart.items[d.id] ?? 0 }));
  const plates = plateCount(lines);
  const subtotal = cartSubtotal(lines);
  const sections = menu.categories
    .map((c) => ({ ...c, dishes: menu.dishes.filter((d) => d.category_id === c.id) }))
    .filter((c) => c.dishes.length > 0);

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="border-b border-border">
        <div className="mx-auto max-w-2xl px-4 pt-6 pb-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <p className="font-display text-3xl font-bold tracking-tight text-primary">{business.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{business.tagline}</p>
            </div>
            <StatusPill business={business} state={state} />
          </div>
          <h1 className="mt-5 text-2xl font-bold">Today's menu</h1>
          <p className="mt-1 text-sm text-muted-foreground">Freshly made today. Pay when your food arrives.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/orders"
              className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-orange bg-background px-4 text-sm font-bold transition-colors hover:bg-accent"
            >
              <ClipboardList className="size-4 text-orange" aria-hidden="true" />
              My Orders
            </Link>
            <Link
              to="/account"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-semibold transition-colors hover:bg-accent"
            >
              <UserRound className="size-4 text-orange" aria-hidden="true" />
              My address
            </Link>
          </div>
        </div>
        {sections.length > 1 ? (
          <nav aria-label="Menu categories" className="mx-auto max-w-2xl overflow-x-auto px-4 pb-3">
            <ul className="flex gap-2">
              {sections.map((c) => (
                <li key={c.id} className="shrink-0">
                  <a
                    href={`#cat-${c.id}`}
                    className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-medium whitespace-nowrap transition-colors hover:border-orange hover:bg-accent"
                  >
                    {c.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      <main className="mx-auto max-w-2xl space-y-8 px-4 py-5">
        <ClosedNotice business={business} state={state} />

        {sections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <UtensilsCrossed className="mx-auto size-10 text-orange" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-bold">Nothing is ready yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              The kitchen hasn't marked any dishes as ready. This page updates by itself as soon as food is ready.
            </p>
          </div>
        ) : (
          sections.map((category, sectionIndex) => (
            <section key={category.id} id={`cat-${category.id}`} className="scroll-mt-4">
              <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
                <span className="h-5 w-1.5 rounded-full bg-orange" aria-hidden="true" />
                {category.name}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {category.dishes.map((dish, dishIndex) => {
                  const first = sectionIndex === 0 && dishIndex === 0;
                  return (
                    <li
                      key={dish.id}
                      className="overflow-hidden rounded-2xl border border-border bg-card shadow-warm"
                    >
                      <div className="aspect-[4/3] bg-muted">
                        {dish.photo_url ? (
                          <img
                            src={dish.photo_url}
                            alt={dish.name}
                            width={960}
                            height={720}
                            {...(first ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center">
                            <UtensilsCrossed className="size-10 text-muted-foreground/50" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="font-sans text-base leading-snug font-semibold">{dish.name}</h3>
                        {dish.description ? (
                          <p className="mt-1 text-sm text-muted-foreground">{dish.description}</p>
                        ) : null}
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <p className="text-lg font-bold text-primary">{formatNaira(dish.price)}</p>
                          <QuantityStepper
                            quantity={cart.items[dish.id] ?? 0}
                            onChange={(q) => cart.setQuantity(dish.id, q)}
                            label={dish.name}
                            addLabel="Add"
                            disabled={closed}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}

        <footer className="pt-4 text-center text-xs text-muted-foreground">
          <Link to="/admin" className="underline underline-offset-4">
            Staff sign in
          </Link>
        </footer>
      </main>

      <WhatsAppButton business={business} raised />

      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background px-4 pt-3 shadow-bar">
        <div className="mx-auto max-w-2xl">
          {closed ? (
            <p className="flex h-14 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
              Closed — ordering is paused
            </p>
          ) : plates > 0 ? (
            <Link
              to="/cart"
              className="flex h-14 items-center justify-between rounded-full bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <span className="flex items-center gap-2 text-base font-bold">
                <ShoppingBag className="size-5" aria-hidden="true" />
                Order · {plates} {plates === 1 ? "plate" : "plates"}
              </span>
              <span className="text-base font-bold">{formatNaira(subtotal)}</span>
            </Link>
          ) : (
            <p className="flex h-14 items-center justify-center gap-2 rounded-full bg-muted text-sm font-semibold text-muted-foreground">
              <ShoppingBag className="size-5" aria-hidden="true" />
              Add a dish to start your order
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
