import { useMemo, useRef, useState } from "react";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowUpDown, Search, UtensilsCrossed, X } from "lucide-react";

import { DishCard } from "@/components/shop/dish-card";
import { DishDetailDialog, type DishItem } from "@/components/shop/dish-detail-dialog";
import {
  AppShell,
  ClosedNotice,
  FloatingCartBar,
  LoadFailed,
  PageHeader,
} from "@/components/shop/shop-shell";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { cartSubtotal, plateCount } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";
import { cn } from "@/lib/utils";

type SortMode = "default" | "price_asc" | "price_desc";

export const Route = createFileRoute("/explore")({
  validateSearch: (search: Record<string, unknown>): { category?: string; q?: string } => ({
    ...(typeof search["category"] === "string" && search["category"]
      ? { category: search["category"] }
      : {}),
    ...(typeof search["q"] === "string" && search["q"] ? { q: search["q"] } : {}),
  }),
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Explore Menu — ANNUAL 64" },
      {
        name: "description",
        content: "Search and browse freshly cooked meals and bakery items from ANNUAL 64.",
      },
      { property: "og:title", content: "Explore Menu — ANNUAL 64" },
      { property: "og:description", content: "Browse today's full menu from ANNUAL 64." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ExploreScreen,
  errorComponent: ExploreError,
});

function ExploreError({ reset }: ErrorComponentProps) {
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

function ExploreScreen() {
  const { business, menu } = useShopData(Route.useLoaderData());
  const state = useShopState(business);
  const cart = useCart();
  const initialSearch = Route.useSearch();
  const closed = state !== null && state !== "open";

  const [query, setQuery] = useState(initialSearch.q ?? "");
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialSearch.category ?? "all",
  );
  const [sort, setSort] = useState<SortMode>("default");
  const [selectedDish, setSelectedDish] = useState<DishItem | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const lines = useMemo(
    () =>
      menu.dishes
        .filter((d) => (cart.items[d.id] ?? 0) > 0)
        .map((d) => ({ price: d.price, quantity: cart.items[d.id] ?? 0 })),
    [menu.dishes, cart.items],
  );
  const plates = plateCount(lines);
  const subtotal = cartSubtotal(lines);

  const categoryNameById = useMemo(
    () => new Map(menu.categories.map((c) => [c.id, c.name])),
    [menu.categories],
  );

  const categoriesWithItems = useMemo(
    () =>
      menu.categories
        .map((c) => ({
          ...c,
          count: menu.dishes.filter((d) => d.category_id === c.id).length,
        }))
        .filter((c) => c.count > 0),
    [menu.categories, menu.dishes],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = menu.dishes.filter((d) => {
      if (selectedCategory !== "all" && d.category_id !== selectedCategory) return false;
      if (!q) return true;
      const catName = (categoryNameById.get(d.category_id) ?? "").toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        (d.description ?? "").toLowerCase().includes(q) ||
        catName.includes(q)
      );
    });
    if (sort === "price_asc") return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === "price_desc") return [...filtered].sort((a, b) => b.price - a.price);
    return filtered;
  }, [menu.dishes, query, selectedCategory, sort, categoryNameById]);

  function cycleSort() {
    setSort((prev) =>
      prev === "default" ? "price_asc" : prev === "price_asc" ? "price_desc" : "default",
    );
  }

  function resetAll() {
    setQuery("");
    setSelectedCategory("all");
    setSort("default");
  }

  const sortLabel =
    sort === "price_asc" ? "Lowest price" : sort === "price_desc" ? "Highest price" : "Sort";

  return (
    <AppShell
      activeTab="explore"
      cartCount={plates}
      cartSubtotal={subtotal}
      business={business}
    >
      <div className="min-h-screen pb-36 md:pb-24">
        <PageHeader
          title="Explore"
          subtitle={`${menu.dishes.length} dishes available today`}
          showBack={false}
          wide
          right={
            <button
              type="button"
              onClick={cycleSort}
              className={cn(
                "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                sort !== "default"
                  ? "border-charcoal bg-charcoal text-charcoal-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              <ArrowUpDown className="size-3.5" aria-hidden="true" />
              <span>{sortLabel}</span>
            </button>
          }
        />

        <main className="mx-auto max-w-5xl space-y-4 px-4 pt-4 sm:px-6">
          <ClosedNotice business={business} state={state} />

          {/* Search input */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dishes, swallow, bakery…"
              aria-label="Search menu dishes"
              className="h-12 w-full rounded-full border border-border bg-card pr-10 pl-11 text-sm text-foreground shadow-card placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Horizontal swipeable category pills */}
          {categoriesWithItems.length > 0 ? (
            <nav aria-label="Filter by category" className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <ul className="flex items-center gap-2 pb-1">
                <li className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    aria-pressed={selectedCategory === "all"}
                    className={cn(
                      "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition-all",
                      selectedCategory === "all"
                        ? "border-charcoal bg-charcoal text-charcoal-foreground shadow-card"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    All
                  </button>
                </li>
                {categoriesWithItems.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <li key={cat.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition-all",
                          active
                            ? "border-charcoal bg-charcoal text-charcoal-foreground shadow-card"
                            : "border-border bg-card text-foreground hover:bg-muted",
                        )}
                      >
                        {cat.name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ) : null}

          {/* Result summary bar */}
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <p>
              Showing <strong className="text-foreground tabular-nums">{results.length}</strong>{" "}
              {results.length === 1 ? "dish" : "dishes"}
            </p>
            {query || selectedCategory !== "all" || sort !== "default" ? (
              <button
                type="button"
                onClick={resetAll}
                className="cursor-pointer font-semibold text-primary underline underline-offset-4"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          {/* Results Grid */}
          {menu.dishes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-16 text-center">
              <UtensilsCrossed className="mx-auto size-10 text-muted-foreground/40" aria-hidden="true" />
              <h2 className="mt-4 font-display text-xl font-semibold">Nothing ready yet</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                The kitchen hasn't turned on any dishes yet. Check back in a moment.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-16 text-center">
              <Search className="mx-auto size-10 text-muted-foreground/40" aria-hidden="true" />
              <h2 className="mt-4 font-display text-xl font-semibold">No dishes found</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Try another search term or switch categories.
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-5 inline-flex h-10 cursor-pointer items-center rounded-full bg-charcoal px-5 text-xs font-semibold text-charcoal-foreground hover:bg-primary"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
              {results.map((dish, idx) => (
                <li key={dish.id}>
                  <DishCard
                    dish={dish}
                    quantity={cart.items[dish.id] ?? 0}
                    closed={closed}
                    priority={idx < 2}
                    tintIndex={idx}
                    onQuantityChange={(q) => cart.setQuantity(dish.id, q)}
                    onInspect={setSelectedDish}
                  />
                </li>
              ))}
            </ul>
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
    </AppShell>
  );
}
