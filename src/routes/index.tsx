import { useMemo, useState } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, Search, SlidersHorizontal, UtensilsCrossed } from "lucide-react";

import { AppOnboarding, AppSplash } from "@/components/shop/app-experience";
import { DishCard } from "@/components/shop/dish-card";
import { DishDetailDialog, type DishItem } from "@/components/shop/dish-detail-dialog";
import {
  AppHeader,
  AppShell,
  ClosedNotice,
  FloatingCartBar,
  LoadFailed,
} from "@/components/shop/shop-shell";
import { ZonePickerSheet } from "@/components/shop/zone-picker-sheet";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, formatClock, plateCount } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "ANNUAL 64 — Food Delivery, Ibeju Lekki" },
      {
        name: "description",
        content:
          "Order freshly cooked Nigerian meals and bakes from ANNUAL 64 in Ibeju Lekki. Pay on delivery.",
      },
      { property: "og:title", content: "ANNUAL 64 — Food Delivery, Ibeju Lekki" },
      {
        property: "og:description",
        content: "Today's menu from ANNUAL 64 Restaurant & Bakery. Order online, pay on delivery.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeScreen,
  errorComponent: HomeError,
  notFoundComponent: () => <LoadFailed onRetry={() => window.location.reload()} />,
});

function HomeError({ reset }: ErrorComponentProps) {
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

function HomeScreen() {
  const { business, menu, zones } = useShopData(Route.useLoaderData());
  const state = useShopState(business);
  const cart = useCart();
  const closed = state !== null && state !== "open";

  const [selectedDish, setSelectedDish] = useState<DishItem | null>(null);
  const [zoneSheetOpen, setZoneSheetOpen] = useState(false);

  const lines = useMemo(
    () =>
      menu.dishes
        .filter((d) => (cart.items[d.id] ?? 0) > 0)
        .map((d) => ({ price: d.price, quantity: cart.items[d.id] ?? 0 })),
    [menu.dishes, cart.items],
  );
  const plates = plateCount(lines);
  const subtotal = cartSubtotal(lines);

  const selectedZone = zones.find((z) => z.id === cart.zoneId) ?? null;

  const sections = useMemo(
    () =>
      menu.categories
        .map((c) => {
          const dishes = menu.dishes.filter((d) => d.category_id === c.id);
          const thumbnail = dishes.find((d) => d.photo_url)?.photo_url ?? null;
          return { ...c, dishes, thumbnail };
        })
        .filter((c) => c.dishes.length > 0),
    [menu.categories, menu.dishes],
  );

  const categoryNameById = useMemo(
    () => new Map(menu.categories.map((c) => [c.id, c.name])),
    [menu.categories],
  );

  const readySpotlight = useMemo(() => {
    const withPhotos = menu.dishes.filter((d) => Boolean(d.photo_url));
    return (withPhotos.length >= 3 ? withPhotos : menu.dishes).slice(0, 6);
  }, [menu.dishes]);

  const totalDishes = menu.dishes.length;

  return (
    <AppShell
      activeTab="home"
      cartCount={plates}
      cartSubtotal={subtotal}
      business={business}
    >
      <AppSplash />
      <AppOnboarding businessName={business.name} />

      <div className="min-h-screen pb-36 md:pb-24">
        <AppHeader
          business={business}
          state={state}
          zoneLabel={selectedZone ? selectedZone.name : "Ibeju Lekki, Lagos"}
          onOpenZone={() => setZoneSheetOpen(true)}
          cartCount={plates}
        />

        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-4 sm:px-6 sm:pt-5">
          <ClosedNotice business={business} state={state} />

          {/* ─── Quick Search Bar (links right into Explore discovery) ─── */}
          <div className="flex items-center gap-2.5">
            <Link
              to="/explore"
              className="flex h-12 flex-1 items-center gap-3 rounded-full border border-border bg-card px-4 text-sm text-muted-foreground shadow-card transition-colors hover:border-foreground/25"
            >
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate">Find your next meal…</span>
            </Link>
            <Link
              to="/explore"
              aria-label="Filter menu"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card transition-transform hover:bg-primary/90 active:scale-95"
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
            </Link>
          </div>

          {/* ─── Compact Dark App Spotlight Banner (matches mobile food-app style) ─── */}
          <section className="overflow-hidden rounded-[26px] bg-charcoal text-charcoal-foreground shadow-warm">
            <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] items-center">
              <div className="p-5 sm:p-6">
                <p className="text-[11px] font-semibold tracking-wider text-orange uppercase">
                  {totalDishes > 0 ? `${totalDishes} ready right now` : "Fresh kitchen"}
                </p>
                <h1 className="mt-1 font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
                  Fresh from {business.name}
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal-foreground/75 sm:text-sm">
                  Pay on delivery · {formatClock(business.opens_at)} – {formatClock(business.closes_at)}
                </p>
                <Link
                  to="/explore"
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-card px-4 text-xs font-bold text-foreground transition-colors hover:bg-orange hover:text-orange-foreground"
                >
                  Browse menu
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="relative h-full min-h-[148px] overflow-hidden sm:min-h-[185px]">
                <img
                  src="/hero-feast.jpg"
                  alt="Nigerian jollof rice, sweet plantain, grilled chicken, and meat pie"
                  fetchPriority="high"
                  className="size-full object-cover object-right"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-charcoal to-transparent"
                />
              </div>
            </div>
          </section>

          {/* ─── Circular Category Chips (matches mobile delivery app pattern) ─── */}
          {sections.length > 0 ? (
            <section aria-label="Categories">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                  Categories
                </h2>
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                >
                  See all
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <ul className="flex gap-3 pb-1">
                  {sections.map((category) => (
                    <li key={category.id} className="shrink-0">
                      <Link
                        to="/explore"
                        search={{ category: category.id }}
                        className="group flex w-20 flex-col items-center gap-1.5 rounded-2xl border border-border bg-card p-2 shadow-card transition-all hover:border-foreground/25 hover:shadow-warm active:scale-95 sm:w-24 sm:p-2.5"
                      >
                        <span className="size-13 overflow-hidden rounded-full bg-tint-peach sm:size-15">
                          {category.thumbnail ? (
                            <img
                              src={category.thumbnail}
                              alt=""
                              loading="lazy"
                              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <span className="flex size-full items-center justify-center">
                              <UtensilsCrossed
                                className="size-5 text-muted-foreground/40"
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </span>
                        <span className="line-clamp-1 w-full text-center text-[11px] font-semibold text-foreground">
                          {category.name}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {/* ─── Empty Menu State ─── */}
          {totalDishes === 0 ? (
            <section className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-16 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint-peach text-primary">
                <UtensilsCrossed className="size-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-xl font-semibold text-foreground">
                Kitchen is warming up
              </h2>
              <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">
                No dishes are marked ready yet. This screen updates automatically as food is ready.
              </p>
            </section>
          ) : (
            <>
              {/* ─── Swipeable Ready Right Now Row ─── */}
              {readySpotlight.length > 0 ? (
                <section aria-label="Ready right now">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                      Ready right now
                    </h2>
                    <Link
                      to="/explore"
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline"
                    >
                      Explore all
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <div className="flex snap-x snap-mandatory gap-3 pb-1 md:grid md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                      {readySpotlight.slice(0, 4).map((dish, idx) => (
                        <div
                          key={`spot-${dish.id}`}
                          className="w-[72vw] max-w-[260px] shrink-0 snap-start md:w-auto md:max-w-none"
                        >
                          <DishCard
                            dish={dish}
                            quantity={cart.items[dish.id] ?? 0}
                            closed={closed}
                            priority={idx === 0}
                            tintIndex={idx}
                            compact
                            onQuantityChange={(q) => cart.setQuantity(dish.id, q)}
                            onInspect={setSelectedDish}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              ) : null}

              {/* ─── Compact Categorized Food Feed ─── */}
              {sections.map((category, sectionIndex) => (
                <section key={category.id} aria-label={category.name}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-foreground sm:text-xl">
                      {category.name}
                    </h2>
                    <Link
                      to="/explore"
                      search={{ category: category.id }}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-muted-foreground hover:text-primary"
                    >
                      {category.dishes.length} items
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
                    {category.dishes.map((dish, dishIndex) => (
                      <li key={dish.id}>
                        <DishCard
                          dish={dish}
                          quantity={cart.items[dish.id] ?? 0}
                          closed={closed}
                          tintIndex={sectionIndex + dishIndex}
                          onQuantityChange={(q) => cart.setQuantity(dish.id, q)}
                          onInspect={setSelectedDish}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </main>
      </div>

      <FloatingCartBar plates={plates} subtotal={subtotal} closed={closed} />

      <DishDetailDialog
        dish={selectedDish}
        categoryName={selectedDish ? categoryNameById.get(selectedDish.category_id) : undefined}
        currentQuantity={selectedDish ? (cart.items[selectedDish.id] ?? 0) : 0}
        closed={closed}
        onSaveQuantity={(dishId, qty) => cart.setQuantity(dishId, qty)}
        onClose={() => setSelectedDish(null)}
      />

      <ZonePickerSheet
        open={zoneSheetOpen}
        onOpenChange={setZoneSheetOpen}
        zones={zones}
        baseFee={business.base_delivery_fee}
        selectedId={selectedZone?.id ?? null}
        onSelect={(zoneId) => cart.setZone(zoneId)}
      />
    </AppShell>
  );
}
