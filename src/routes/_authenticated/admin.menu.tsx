import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Pencil, Plus, Search, Trash2, UtensilsCrossed, X } from "lucide-react";
import { toast } from "sonner";

import { fieldClass, primaryButton, quietButton, useAdmin } from "@/components/admin/admin-context";
import { DishDialog } from "@/components/admin/dish-dialog";
import { supabase } from "@/integrations/supabase/client";
import {
  adminCategoriesQuery,
  adminDishesQuery,
  check,
  isReady,
  type Category,
  type Dish,
} from "@/lib/admin-queries";
import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/menu")({
  component: MenuAdminPage,
});

type Work = () => PromiseLike<{ data: unknown; error: { message: string } | null }>;

function MenuAdminPage() {
  const { business } = useAdmin();
  const queryClient = useQueryClient();
  const dishes = useQuery(adminDishesQuery(business.id));
  const categories = useQuery(adminCategoriesQuery(business.id));
  const [dialog, setDialog] = useState<{ dish: Dish | null } | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const change = useMutation({
    mutationFn: async (work: Work) => check(await work()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
    onError: () => toast.error("That change didn't save. Please try again."),
  });

  if (dishes.isPending || categories.isPending) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-44 rounded-full" />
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
        We couldn't load the menu. Please refresh.
      </p>
    );
  }

  const cats = categories.data;
  const all = dishes.data;
  const query = search.trim().toLowerCase();
  const nextSort = (list: ReadonlyArray<{ sort_order: number }>) =>
    list.reduce((max, x) => Math.max(max, x.sort_order), 0) + 1;

  function addCategory(event: FormEvent) {
    event.preventDefault();
    const name = newCategory.trim();
    if (name.length < 1 || name.length > 60) {
      return void toast.error("Enter a category name of up to 60 characters.");
    }
    change.mutate(
      () =>
        supabase
          .from("categories")
          .insert({ business_id: business.id, name, sort_order: nextSort(cats) }),
      {
        onSuccess: () => {
          setNewCategory("");
          toast.success(`Added category "${name}"`);
        },
      },
    );
  }

  function saveRename() {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (name.length < 1 || name.length > 60) {
      return void toast.error("Enter a category name of up to 60 characters.");
    }
    change.mutate(() => supabase.from("categories").update({ name }).eq("id", renaming.id), {
      onSuccess: () => setRenaming(null),
    });
  }

  function deleteCategory(category: Category) {
    if (all.some((d) => d.category_id === category.id)) {
      return void toast.error(`Move or delete the dishes in ${category.name} first.`);
    }
    change.mutate(() => supabase.from("categories").delete().eq("id", category.id));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-primary uppercase">Catalogue</p>
          <h1 className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-foreground">
            Menu management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {all.length} {all.length === 1 ? "dish" : "dishes"} across {cats.length}{" "}
            {cats.length === 1 ? "category" : "categories"}.
          </p>
        </div>
        <button
          type="button"
          className={primaryButton}
          disabled={cats.length === 0}
          title={cats.length === 0 ? "Add a category first" : undefined}
          onClick={() => setDialog({ dish: null })}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add dish
        </button>
      </div>

      {/* Search */}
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
            placeholder="Search menu dishes…"
            aria-label="Search menu dishes"
            className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-10 text-sm text-foreground shadow-card placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none"
          />
        </div>
      ) : null}

      {cats.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center text-sm text-muted-foreground">
          Start by adding a category below, such as "Rice Dishes" or "Bakery".
        </p>
      ) : null}

      {/* Categories & Dishes */}
      <div className="space-y-8">
        {cats.map((category) => {
          const items = all
            .filter((d) => d.category_id === category.id)
            .filter(
              (d) =>
                !query ||
                d.name.toLowerCase().includes(query) ||
                d.description.toLowerCase().includes(query),
            );
          if (query && items.length === 0) return null;

          return (
            <section key={category.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2.5">
                {renaming?.id === category.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`rename-${category.id}`} className="sr-only">
                      Category name
                    </label>
                    <input
                      id={`rename-${category.id}`}
                      value={renaming.name}
                      maxLength={60}
                      onChange={(e) => setRenaming({ id: category.id, name: e.target.value })}
                      className={fieldClass + " h-10 max-w-xs"}
                    />
                    <button
                      type="button"
                      onClick={saveRename}
                      disabled={change.isPending}
                      className={primaryButton + " h-9 px-3.5"}
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenaming(null)}
                      className={quietButton + " h-9 px-3"}
                      aria-label="Cancel rename"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-display text-xl font-semibold text-foreground">
                        {category.name}
                      </h2>
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {items.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRenaming({ id: category.id, name: category.name })}
                        aria-label={`Rename ${category.name}`}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(category)}
                        aria-label={`Delete ${category.name}`}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </div>

              {items.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border bg-card/50 p-5 text-sm text-muted-foreground">
                  No dishes in this category yet.
                </p>
              ) : (
                <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                  {items.map((dish) => {
                    const available = isReady(dish);
                    return (
                      <li
                        key={dish.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5 transition-colors hover:bg-muted/25 sm:flex-nowrap sm:px-4"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-tint-peach sm:size-16">
                            {dish.photo_url ? (
                              <img
                                src={dish.photo_url}
                                alt=""
                                loading="lazy"
                                width={64}
                                height={64}
                                className="size-full object-cover"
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
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-foreground sm:text-[15px]">
                                {dish.name}
                              </p>
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                  available
                                    ? "bg-success/12 text-success"
                                    : "bg-muted text-muted-foreground",
                                )}
                              >
                                {available ? "Ready" : "Off"}
                              </span>
                            </div>
                            {dish.description ? (
                              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                                {dish.description}
                              </p>
                            ) : null}
                            <p className="mt-1 text-sm font-bold text-primary tabular-nums">
                              {formatNaira(dish.price)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {confirmDelete === dish.id ? (
                            <>
                              <button
                                type="button"
                                disabled={change.isPending}
                                onClick={() =>
                                  change.mutate(
                                    () => supabase.from("dishes").delete().eq("id", dish.id),
                                    { onSuccess: () => setConfirmDelete(null) },
                                  )
                                }
                                className={
                                  quietButton +
                                  " h-9 border-destructive/40 px-3 text-destructive hover:bg-destructive/10"
                                }
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className={quietButton + " h-9 px-3"}
                              >
                                Keep
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setDialog({ dish })}
                                className={quietButton + " h-9 px-3.5"}
                                aria-label={`Edit ${dish.name}`}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(dish.id)}
                                aria-label={`Delete ${dish.name}`}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Add Category Card */}
      <form
        onSubmit={addCategory}
        className="rounded-2xl border border-border bg-tint-oat/50 p-5 shadow-card"
      >
        <label htmlFor="new-category" className="mb-2 block text-sm font-bold text-foreground">
          Add a new category
        </label>
        <div className="flex flex-wrap gap-2.5">
          <input
            id="new-category"
            value={newCategory}
            maxLength={60}
            placeholder="e.g. Small Chops, Drinks, Bakery"
            onChange={(e) => setNewCategory(e.target.value)}
            className={fieldClass + " min-w-0 flex-1 bg-card"}
          />
          <button type="submit" disabled={change.isPending} className={quietButton}>
            <Plus className="size-4" aria-hidden="true" />
            Add category
          </button>
        </div>
      </form>

      {dialog ? (
        <DishDialog
          key={dialog.dish?.id ?? "new"}
          businessId={business.id}
          categories={cats}
          dish={dialog.dish}
          nextSortOrder={nextSort(all)}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
