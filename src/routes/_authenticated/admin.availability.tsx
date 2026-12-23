import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Search, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";

import { quietButton, useAdmin } from "@/components/admin/admin-context";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  adminCategoriesQuery,
  adminDishesQuery,
  check,
  isReady,
  type Dish,
} from "@/lib/admin-queries";
import { formatClock, formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/availability")({
  component: AvailabilityPage,
});

function AvailabilityPage() {
  const { business } = useAdmin();
  const queryClient = useQueryClient();
  const dishes = useQuery({ ...adminDishesQuery(business.id), refetchInterval: 60_000 });
  const categories = useQuery(adminCategoriesQuery(business.id));
  const [search, setSearch] = useState("");
  const key = adminDishesQuery(business.id).queryKey;

  const toggle = useMutation({
    mutationFn: async ({ ids, ready }: { ids: string[]; ready: boolean }) =>
      check(await supabase.rpc("set_dishes_ready", { _dish_ids: ids, _ready: ready })),
    onMutate: async ({ ids, ready }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Dish[]>(key);
      const until = ready ? new Date(Date.now() + 3_600_000).toISOString() : null;
      queryClient.setQueryData<Dish[]>(key, (list) =>
        list?.map((d) => (ids.includes(d.id) ? { ...d, ready_until: until } : d)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error("That didn't save. Please try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  if (dishes.isPending || categories.isPending) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-56 rounded-full" />
        <div className="skeleton h-20 w-full rounded-2xl" />
        <div className="skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }
  if (dishes.isError || categories.isError) {
    return (
      <p
        role="alert"
        className="rounded-2xl border border-destructive/30 bg-destructive/8 p-6 text-center text-sm font-semibold text-destructive"
      >
        We couldn't load the dishes. Please refresh.
      </p>
    );
  }

  const all = dishes.data;
  const readyCount = all.filter((d) => isReady(d)).length;
  const query = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-wider text-primary uppercase">
          Kitchen control
        </p>
        <h1 className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-foreground">
          Daily availability
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Toggle dishes as they're ready. Customers see updates instantly. Everything resets to Not
          ready at <strong>{formatClock(business.closes_at)}</strong>.
        </p>
      </div>

      {/* Summary & Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-success/12 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-bold text-foreground tabular-nums">
              {readyCount} of {all.length} ready
            </p>
            <p className="text-xs text-muted-foreground">
              {all.length - readyCount} currently unavailable to customers
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={quietButton}
            disabled={toggle.isPending || all.length === 0}
            onClick={() => toggle.mutate({ ids: all.map((d) => d.id), ready: true })}
          >
            Mark all ready
          </button>
          <button
            type="button"
            className={quietButton}
            disabled={toggle.isPending || all.length === 0}
            onClick={() => toggle.mutate({ ids: all.map((d) => d.id), ready: false })}
          >
            Mark all unavailable
          </button>
        </div>
      </div>

      {all.length > 0 ? (
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter dishes…"
            aria-label="Filter dishes"
            className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-10 text-sm text-foreground shadow-card placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none"
          />
        </div>
      ) : null}

      {all.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
          <h2 className="font-display text-xl font-semibold text-foreground">No dishes yet</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Add dishes to your menu before toggling availability.
          </p>
          <Link
            to="/admin/menu"
            className="mt-4 inline-flex h-10 items-center rounded-full bg-charcoal px-5 text-xs font-semibold text-charcoal-foreground hover:bg-primary"
          >
            Go to menu
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {categories.data.map((category) => {
            const items = all
              .filter((d) => d.category_id === category.id)
              .filter((d) => !query || d.name.toLowerCase().includes(query));
            if (items.length === 0) return null;
            const catReady = items.filter((d) => isReady(d)).length;
            return (
              <section key={category.id}>
                <div className="mb-2.5 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-foreground">
                    {category.name}
                  </h2>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {catReady}/{items.length} ready
                  </span>
                </div>
                <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                  {items.map((dish) => {
                    const ready = isReady(dish);
                    const id = `ready-${dish.id}`;
                    return (
                      <li
                        key={dish.id}
                        className="flex items-center justify-between gap-3 p-3.5 transition-colors hover:bg-muted/30 sm:px-4"
                      >
                        <label
                          htmlFor={id}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5"
                        >
                          <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-tint-peach">
                            {dish.photo_url ? (
                              <img
                                src={dish.photo_url}
                                alt=""
                                loading="lazy"
                                width={48}
                                height={48}
                                className={cn(
                                  "size-full object-cover transition-opacity",
                                  !ready && "opacity-50 grayscale-[35%]",
                                )}
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center">
                                <UtensilsCrossed
                                  className="size-5 text-muted-foreground/30"
                                  aria-hidden="true"
                                />
                              </div>
                            )}
                          </div>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-foreground">
                              {dish.name}
                            </span>
                            <span className="block text-xs text-muted-foreground tabular-nums">
                              {formatNaira(dish.price)}
                            </span>
                          </span>
                        </label>

                        <div className="flex shrink-0 items-center gap-3">
                          <span
                            className={cn(
                              "hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex",
                              ready
                                ? "bg-success/12 text-success"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {ready ? "Available" : "Unavailable"}
                          </span>
                          <Switch
                            id={id}
                            checked={ready}
                            onCheckedChange={(next) =>
                              toggle.mutate({ ids: [dish.id], ready: next })
                            }
                            className="h-7 w-12 data-[state=checked]:bg-success [&>span]:size-6 [&>span]:data-[state=checked]:translate-x-5"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
