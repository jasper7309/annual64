import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { fieldClass, primaryButton, quietButton, useAdmin } from "@/components/admin/admin-context";
import { DishDialog } from "@/components/admin/dish-dialog";
import { supabase } from "@/integrations/supabase/client";
import { adminCategoriesQuery, adminDishesQuery, check, type Category, type Dish } from "@/lib/admin-queries";
import { formatNaira } from "@/lib/ordering";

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

  const change = useMutation({
    mutationFn: async (work: Work) => check(await work()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
    onError: () => toast.error("That change didn't save. Please try again."),
  });

  if (dishes.isPending || categories.isPending) return <p className="py-10 text-center text-sm text-muted-foreground">Loading the menu…</p>;
  if (dishes.isError || categories.isError) {
    return <p role="alert" className="py-10 text-center text-sm font-semibold text-destructive">We couldn't load the menu. Please refresh.</p>;
  }
  const cats = categories.data;
  const all = dishes.data;
  const nextSort = (list: ReadonlyArray<{ sort_order: number }>) => list.reduce((max, x) => Math.max(max, x.sort_order), 0) + 1;

  function addCategory(event: FormEvent) {
    event.preventDefault();
    const name = newCategory.trim();
    if (name.length < 1 || name.length > 60) return void toast.error("Enter a category name of up to 60 characters.");
    change.mutate(() => supabase.from("categories").insert({ business_id: business.id, name, sort_order: nextSort(cats) }), {
      onSuccess: () => setNewCategory(""),
    });
  }

  function saveRename() {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (name.length < 1 || name.length > 60) return void toast.error("Enter a category name of up to 60 characters.");
    change.mutate(() => supabase.from("categories").update({ name }).eq("id", renaming.id), { onSuccess: () => setRenaming(null) });
  }

  function deleteCategory(category: Category) {
    if (all.some((d) => d.category_id === category.id)) {
      return void toast.error(`Move or delete the dishes in ${category.name} first.`);
    }
    change.mutate(() => supabase.from("categories").delete().eq("id", category.id));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Menu</h1>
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
      <p className="mt-1 text-sm text-muted-foreground">Add and edit dishes, photos, prices and categories.</p>

      {cats.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
          Start by adding a category below, such as "Rice Dishes".
        </p>
      ) : null}

      {cats.map((category) => {
        const items = all.filter((d) => d.category_id === category.id);
        return (
          <section key={category.id} className="mt-6">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {renaming?.id === category.id ? (
                <>
                  <label htmlFor={`rename-${category.id}`} className="sr-only">
                    Category name
                  </label>
                  <input
                    id={`rename-${category.id}`}
                    value={renaming.name}
                    maxLength={60}
                    onChange={(e) => setRenaming({ id: category.id, name: e.target.value })}
                    className={fieldClass + " max-w-xs"}
                  />
                  <button type="button" onClick={saveRename} disabled={change.isPending} className={quietButton} aria-label="Save category name">
                    <Check className="size-4" aria-hidden="true" />
                    Save
                  </button>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-bold">{category.name}</h2>
                  <button
                    type="button"
                    onClick={() => setRenaming({ id: category.id, name: category.name })}
                    aria-label={`Rename ${category.name}`}
                    className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCategory(category)}
                    aria-label={`Delete ${category.name}`}
                    className="flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">No dishes in this category yet.</p>
            ) : (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {items.map((dish) => (
                  <li key={dish.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3">
                    <div className="size-14 overflow-hidden rounded-xl bg-muted">
                      {dish.photo_url ? <img src={dish.photo_url} alt="" loading="lazy" width={56} height={56} className="size-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-semibold">{dish.name}</p>
                      <p className="text-sm font-bold text-primary">{formatNaira(dish.price)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {confirmDelete === dish.id ? (
                        <>
                          <button
                            type="button"
                            disabled={change.isPending}
                            onClick={() => change.mutate(() => supabase.from("dishes").delete().eq("id", dish.id), { onSuccess: () => setConfirmDelete(null) })}
                            className={quietButton + " border-destructive text-destructive"}
                          >
                            Delete
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className={quietButton}>
                            Keep
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" onClick={() => setDialog({ dish })} className={quietButton} aria-label={`Edit ${dish.name}`}>
                            <Pencil className="size-4" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(dish.id)}
                            aria-label={`Delete ${dish.name}`}
                            className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <form onSubmit={addCategory} className="mt-8 rounded-2xl bg-muted p-4">
        <label htmlFor="new-category" className="mb-1 block text-sm font-bold">
          Add a category
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="new-category"
            value={newCategory}
            maxLength={60}
            placeholder="For example: Small Chops"
            onChange={(e) => setNewCategory(e.target.value)}
            className={fieldClass + " min-w-0 flex-1"}
          />
          <button type="submit" disabled={change.isPending} className={quietButton}>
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
