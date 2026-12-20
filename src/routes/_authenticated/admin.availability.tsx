import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { quietButton, useAdmin } from "@/components/admin/admin-context";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { adminCategoriesQuery, adminDishesQuery, check, isReady, type Dish } from "@/lib/admin-queries";
import { formatClock, formatNaira } from "@/lib/ordering";

export const Route = createFileRoute("/_authenticated/admin/availability")({
  component: AvailabilityPage,
});

function AvailabilityPage() {
  const { business } = useAdmin();
  const queryClient = useQueryClient();
  const dishes = useQuery({ ...adminDishesQuery(business.id), refetchInterval: 60_000 });
  const categories = useQuery(adminCategoriesQuery(business.id));
  const key = adminDishesQuery(business.id).queryKey;

  const toggle = useMutation({
    mutationFn: async ({ ids, ready }: { ids: string[]; ready: boolean }) =>
      check(await supabase.rpc("set_dishes_ready", { _dish_ids: ids, _ready: ready })),
    onMutate: async ({ ids, ready }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Dish[]>(key);
      const until = ready ? new Date(Date.now() + 3_600_000).toISOString() : null;
      queryClient.setQueryData<Dish[]>(key, (list) => list?.map((d) => (ids.includes(d.id) ? { ...d, ready_until: until } : d)));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error("That didn't save. Please try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  if (dishes.isPending || categories.isPending) return <p className="py-10 text-center text-sm text-muted-foreground">Loading dishes…</p>;
  if (dishes.isError || categories.isError) {
    return <p role="alert" className="py-10 text-center text-sm font-semibold text-destructive">We couldn't load the dishes. Please refresh.</p>;
  }

  const all = dishes.data;
  const readyCount = all.filter((d) => isReady(d)).length;

  return (
    <div>
      <h1 className="text-2xl font-bold">Today's dishes</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Turn on what is ready. Customers see it straight away. Everything goes back to Not ready at{" "}
        {formatClock(business.closes_at)} every night.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted p-3">
        <p className="text-sm font-bold">
          {readyCount} of {all.length} ready
        </p>
        <div className="flex gap-2">
          <button type="button" className={quietButton} disabled={toggle.isPending || all.length === 0} onClick={() => toggle.mutate({ ids: all.map((d) => d.id), ready: true })}>
            All ready
          </button>
          <button type="button" className={quietButton} disabled={toggle.isPending || all.length === 0} onClick={() => toggle.mutate({ ids: all.map((d) => d.id), ready: false })}>
            All not ready
          </button>
        </div>
      </div>

      {all.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <h2 className="text-lg font-bold">No dishes yet</h2>
          <Link to="/admin/menu" className="mt-2 inline-block font-semibold text-primary underline underline-offset-4">
            Add dishes to the menu
          </Link>
        </div>
      ) : (
        categories.data.map((category) => {
          const items = all.filter((d) => d.category_id === category.id);
          if (items.length === 0) return null;
          return (
            <section key={category.id} className="mt-6">
              <h2 className="mb-2 text-lg font-bold">{category.name}</h2>
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {items.map((dish) => {
                  const ready = isReady(dish);
                  const id = `ready-${dish.id}`;
                  return (
                    <li key={dish.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
                      <label htmlFor={id} className="min-w-0 cursor-pointer">
                        <span className="block text-sm leading-snug font-semibold">{dish.name}</span>
                        <span className="text-xs text-muted-foreground">{formatNaira(dish.price)}</span>
                      </label>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={ready ? "text-xs font-bold text-success" : "text-xs font-semibold text-muted-foreground"}>
                          {ready ? "Ready" : "Not ready"}
                        </span>
                        <Switch
                          id={id}
                          checked={ready}
                          onCheckedChange={(next) => toggle.mutate({ ids: [dish.id], ready: next })}
                          className="h-7 w-12 data-[state=checked]:bg-success [&>span]:size-6 [&>span]:data-[state=checked]:translate-x-5"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
