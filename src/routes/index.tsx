import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowRight, Clock, Search, ShoppingBag, Sparkles, UtensilsCrossed, X } from "lucide-react";

import { DishCard } from "@/components/shop/dish-card";
import { DishDetailDialog, type DishItem } from "@/components/shop/dish-detail-dialog";
import {
  ClosedNotice,
  LoadFailed,
  MobileBottomNav,
  ShopFooter,
  ShopHeader,
  WhatsAppButton,
} from "@/components/shop/shop-shell";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, formatClock, formatNaira, plateCount } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "ANNUAL 64 — Restaurant & Bakery, Ibeju Lekki" },
      {
        name: "description",
        content:
          "Order freshly cooked meals and bakes from ANNUAL 64 Restaurant & Bakery in Ibeju Lekki. Pay on delivery.",
      },
      { property: "og:title", content: "ANNUAL 64 — Restaurant & Bakery, Ibeju Lekki" },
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

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedDish, setSelectedDish] = useState<DishItem | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const lines = useMemo(
    () =>
      menu.dishes
        .filter((d) => (cart.items[d.id] ?? 0) > 0)
        .map((d) => ({ price: d.price, quantity: cart.items[d.id] ?? 0 })),
    [menu.dishes, cart.items],
  );
  const plates = plateCount(lines);
  const subtotal = cartSubtotal(lines);

  const sections = useMemo(
    () =>
      menu.categories
        .map((c) => ({ ...c, dishes: menu.dishes.filter((d) => d.category_id === c.id) }))
        .filter((c) => c.dishes.length > 0),
    [menu.categories, menu.dishes],
  );

  const categoryNameById = useMemo(
    () => new Map(menu.categories.map((c) => [c.id, c.name])),
    [menu.categories],
  );

  const totalDishes = menu.dishes.length;
  const query = search.trim().toLowerCase();

  // Featured meals: real ready dishes that have photos (no fabricated popularity/discounts)
  const featuredDishes = useMemo(() => {
    if (query || activeCategory !== "all" || totalDishes < 4) return [];
    const withPhotos = menu.dishes.filter((d) => Boolean(d.photo_url));
    return (withPhotos.length >= 3 ? withPhotos : menu.dishes).slice(0, 4);
  }, [menu.dishes, query, activeCategory, totalDishes]);

  const filteredSections = useMemo(() => {
    return sections
      .filter((s) => activeCategory === "all" || s.id === activeCategory)
      .map((s) => ({
        ...s,
        dishes: query
          ? s.dishes.filter(
              (d) =>
                d.name.toLowerCase().includes(query) ||
                (d.description ?? "").toLowerCase().includes(query) ||
                s.name.toLowerCase().includes(query),
            )
          : s.dishes,
      }))
      .filter((s) => s.dishes.length > 0);
  }, [sections, activeCategory, query]);

  const matchedCount = filteredSections.reduce((sum, s) => sum + s.dishes.length, 0);

  function resetFilters() {
    setSearch("");
    setActiveCategory("all");
  }

  return (
    <div className="min-h-screen bg-background pb-36 md:pb-24">
      <a
        href="#menu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-charcoal focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-charcoal-foreground"
      >
        Skip to menu
      </a>

      <ShopHeader business={business} state={state} cartCount={plates} />

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* ─── Closed banner ───────────────────────────────── */}
        <ClosedNotice business={business} state={state} className="mt-5" />

        {/* ─── Editorial Hero ──────────────────────────────── */}
        <section className="animate-fade-up pt-5 sm:pt-7">
          <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-tint-oat shadow-card">
            <div className="grid items-center gap-0 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
              {/* Left copy */}
              <div className="relative z-10 p-6 sm:p-8 lg:p-11">
                <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/90 px-3 py-1 text-xs font-semibold text-foreground shadow-card">
                  <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                  <span>
                    {totalDishes > 0
                      ? `${totalDishes} ${totalDishes === 1 ? "dish" : "dishes"} ready today`
                      : "Freshly cooked daily"}
                  </span>
                </div>

                <h1 className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-4xl lg:text-[2.85rem]">
                  Good food. <span className="text-primary">Made fresh.</span>
                  <br />
                  Delivered to you.
                </h1>

                <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  {business.tagline?.trim() ||
                    "Classic Nigerian meals and warm bakery favourites from our kitchen in Ibeju Lekki — ordered in seconds, paid at your door."}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href="#menu"
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-charcoal px-6 text-sm font-semibold text-charcoal-foreground shadow-card transition-all hover:bg-primary active:scale-[0.98]"
                  >
                    Explore menu
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Clock className="size-3.5 text-primary" aria-hidden="true" />
                    {formatClock(business.opens_at)} – {formatClock(business.closes_at)}
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="rounded-full bg-card/85 px-3 py-1 border border-border/60">
                    Pay on delivery
                  </span>
                  <span className="rounded-full bg-card/85 px-3 py-1 border border-border/60">
                    No account needed
                  </span>
                  <span className="rounded-full bg-card/85 px-3 py-1 border border-border/60">
                    Ibeju Lekki delivery
                  </span>
                </div>
              </div>

              {/* Right editorial food photograph */}
              <div className="relative aspect-[16/10] w-full overflow-hidden md:aspect-auto md:h-full md:min-h-[340px]">
                <img
                  src="/hero-feast.jpg"
                  alt="Fresh Nigerian jollof rice, fried sweet plantain, grilled peppered chicken, and flaky meat pie from ANNUAL 64"
                  fetchPriority="high"
                  className="size-full object-cover object-right md:object-center"
                />
                {/* Subtle left fade on desktop so image merges seamlessly with ivory hero card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden md:block md:absolute md:inset-y-0 md:left-0 md:w-20 md:bg-gradient-to-r md:from-tint-oat md:to-transparent"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─── Discovery Bar: Search + Category Chips ──────── */}
        <section aria-label="Search and filter menu" className="mt-7 space-y-3.5 sm:mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search dishes"
                placeholder="Search jollof, meat pie, swallow…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-12 w-full rounded-full border border-border bg-card pr-10 pl-11 text-sm text-foreground shadow-card transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {query || activeCategory !== "all" ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>
                  Showing <strong className="text-foreground">{matchedCount}</strong>{" "}
                  {matchedCount === 1 ? "dish" : "dishes"}
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="cursor-pointer font-semibold text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  Reset
                </button>
              </div>
            ) : totalDishes > 0 ? (
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Tap any dish for details and description
              </p>
            ) : null}
          </div>

          {sections.length > 1 ? (
            <nav
              aria-label="Menu categories"
              className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
            >
              <ul className="flex items-center gap-2 pb-1">
                <li className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveCategory("all")}
                    aria-pressed={activeCategory === "all"}
                    className={cn(
                      "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition-all",
                      activeCategory === "all"
                        ? "border-charcoal bg-charcoal text-charcoal-foreground shadow-card"
                        : "border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted",
                    )}
                  >
                    All menu
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        activeCategory === "all"
                          ? "text-charcoal-foreground/75"
                          : "text-muted-foreground",
                      )}
                    >
                      {totalDishes}
                    </span>
                  </button>
                </li>
                {sections.map((category) => {
                  const active = activeCategory === category.id;
                  return (
                    <li key={category.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveCategory(category.id)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition-all",
                          active
                            ? "border-charcoal bg-charcoal text-charcoal-foreground shadow-card"
                            : "border-border bg-card text-foreground hover:border-foreground/30 hover:bg-muted",
                        )}
                      >
                        {category.name}
                        <span
                          className={cn(
                            "text-[11px] tabular-nums",
                            active ? "text-charcoal-foreground/75" : "text-muted-foreground",
                          )}
                        >
                          {category.dishes.length}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ) : null}
        </section>

        {/* ─── Featured / Ready Right Now ──────────────────── */}
        {featuredDishes.length > 0 ? (
          <section className="mt-8 animate-fade-up">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                  From the kitchen
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-foreground">
                  Ready right now
                </h2>
              </div>
              <a
                href="#menu"
                className="shrink-0 text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                Browse all
              </a>
            </div>

            <div className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 lg:grid-cols-4 sm:gap-4">
              {featuredDishes.map((dish, idx) => (
                <DishCard
                  key={`featured-${dish.id}`}
                  dish={dish}
                  quantity={cart.items[dish.id] ?? 0}
                  closed={closed}
                  priority={idx === 0}
                  tintIndex={idx}
                  compact
                  onQuantityChange={(q) => cart.setQuantity(dish.id, q)}
                  onInspect={setSelectedDish}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* ─── Full Categorized Menu ───────────────────────── */}
        <div id="menu" className="mt-10 scroll-mt-24 space-y-11">
          {totalDishes === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint-peach text-primary">
                <UtensilsCrossed className="size-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold text-foreground">
                Today's menu is being prepared
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                The kitchen hasn't marked any dishes as ready yet. This page updates automatically
                the moment fresh food comes out.
              </p>
            </div>
          ) : filteredSections.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Search className="size-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold text-foreground">
                No matching dishes
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                We couldn't find anything matching "{search}". Try another keyword or browse all
                categories.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex h-11 cursor-pointer items-center rounded-full bg-charcoal px-6 text-sm font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
              >
                Show full menu
              </button>
            </div>
          ) : (
            filteredSections.map((category, sectionIndex) => (
              <section
                key={category.id}
                id={`cat-${category.id}`}
                className="scroll-mt-24 animate-fade-up"
                style={{ animationDelay: `${Math.min(sectionIndex, 4) * 45}ms` }}
              >
                <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-border/70 pb-3">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                      {category.name}
                    </h2>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {category.dishes.length} {category.dishes.length === 1 ? "item" : "items"}
                    </span>
                  </div>
                </div>

                <ul className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4">
                  {category.dishes.map((dish, dishIndex) => (
                    <li key={dish.id} className="flex">
                      <div className="w-full">
                        <DishCard
                          dish={dish}
                          quantity={cart.items[dish.id] ?? 0}
                          closed={closed}
                          priority={
                            featuredDishes.length === 0 && sectionIndex === 0 && dishIndex === 0
                          }
                          tintIndex={sectionIndex + dishIndex}
                          onQuantityChange={(q) => cart.setQuantity(dish.id, q)}
                          onInspect={setSelectedDish}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </main>

      <ShopFooter business={business} />

      <WhatsAppButton business={business} raised={plates > 0} />

      {/* ─── Floating Cart Action Bar (when cart has items) ─── */}
      {!closed && plates > 0 ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6">
          <Link
            to="/cart"
            className="pointer-events-auto flex h-14 w-full max-w-md items-center justify-between gap-3 rounded-full bg-charcoal px-5 text-charcoal-foreground shadow-elevated transition-all hover:bg-primary active:scale-[0.98]"
          >
            <span className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground tabular-nums">
                {plates}
              </span>
              <span>{plates === 1 ? "1 plate in cart" : `${plates} plates in cart`}</span>
            </span>
            <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
              {formatNaira(subtotal)}
              <ShoppingBag className="size-4" aria-hidden="true" />
            </span>
          </Link>
        </div>
      ) : null}

      <MobileBottomNav active="menu" cartCount={plates} />

      <DishDetailDialog
        dish={selectedDish}
        categoryName={selectedDish ? categoryNameById.get(selectedDish.category_id) : undefined}
        currentQuantity={selectedDish ? (cart.items[selectedDish.id] ?? 0) : 0}
        closed={closed}
        onSaveQuantity={(dishId, qty) => cart.setQuantity(dishId, qty)}
        onClose={() => setSelectedDish(null)}
      />
    </div>
  );
}
