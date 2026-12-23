import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ImagePlus, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { fieldClass, primaryButton, quietButton } from "@/components/admin/admin-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { check, type Category, type Dish } from "@/lib/admin-queries";

const dishSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter the dish name")
    .max(120, "Name must be 120 characters or fewer"),
  description: z.string().trim().max(300, "Description must be 300 characters or fewer"),
  price: z
    .number({ message: "Enter a price" })
    .int("Use whole naira")
    .min(0, "Price can't be negative")
    .max(10_000_000),
  category_id: z.string().uuid("Choose a category"),
});

const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

interface Props {
  businessId: string;
  categories: Category[];
  dish: Dish | null;
  nextSortOrder: number;
  onClose: () => void;
}

export function DishDialog({ businessId, categories, dish, nextSortOrder, onClose }: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(dish?.name ?? "");
  const [description, setDescription] = useState(dish?.description ?? "");
  const [price, setPrice] = useState(dish ? String(dish.price) : "");
  const [categoryId, setCategoryId] = useState(dish?.category_id ?? categories[0]?.id ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(dish?.photo_url ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (values: z.infer<typeof dishSchema>) => {
      let photo = photoUrl;
      if (file) {
        const ext = PHOTO_TYPES[file.type] ?? "jpg";
        const path = `${businessId}/${crypto.randomUUID()}.${ext}`;
        check(
          await supabase.storage
            .from("dish-photos")
            .upload(path, file, { contentType: file.type, cacheControl: "31536000" }),
        );
        const signed = check(
          await supabase.storage.from("dish-photos").createSignedUrl(path, TEN_YEARS),
        );
        if (!signed) throw new Error("Photo link missing");
        photo = signed.signedUrl;
      }
      if (dish) {
        check(
          await supabase
            .from("dishes")
            .update({ ...values, photo_url: photo })
            .eq("id", dish.id),
        );
      } else {
        check(
          await supabase.from("dishes").insert({
            ...values,
            photo_url: photo,
            business_id: businessId,
            sort_order: nextSortOrder,
          }),
        );
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "dishes"] });
      toast.success(
        dish ? "Dish updated" : "Dish added — turn it on under Availability when ready.",
      );
      onClose();
    },
    onError: () => setError("We couldn't save this dish. Please try again."),
  });

  function pickPhoto(next: File | undefined) {
    if (!next) return;
    if (!(next.type in PHOTO_TYPES)) return setError("Use a JPG, PNG or WebP photo.");
    if (next.size > 5 * 1024 * 1024)
      return setError("That photo is larger than 5 MB. Choose a smaller one.");
    setError(null);
    setFile(next);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(next));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = dishSchema.safeParse({
      name,
      description,
      price: price.trim() === "" ? Number.NaN : Number(price),
      category_id: categoryId,
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the details");
    setError(null);
    save.mutate(parsed.data);
  }

  const shown = preview ?? photoUrl;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-elevated">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-semibold text-foreground">
            {dish ? "Edit dish" : "Add a new dish"}
          </DialogTitle>
          <DialogDescription>
            Customers see the photo, dish name, description and price on the menu.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="mt-2 space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-tint-oat/40 p-3.5">
            <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-tint-peach">
              {shown ? (
                <img src={shown} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center">
                  <UtensilsCrossed className="size-8 text-muted-foreground/30" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className={quietButton + " cursor-pointer"}>
                <ImagePlus className="size-4" aria-hidden="true" />
                {shown ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => pickPhoto(e.target.files?.[0])}
                />
              </label>
              <p className="text-[11px] text-muted-foreground">JPG, PNG or WebP up to 5 MB.</p>
              {shown ? (
                <button
                  type="button"
                  className="block cursor-pointer text-xs font-semibold text-destructive underline underline-offset-4"
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                    setPhotoUrl(null);
                  }}
                >
                  Remove photo
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="dish-name"
              className="mb-1.5 block text-xs font-semibold text-foreground/80"
            >
              Full name
            </label>
            <input
              id="dish-name"
              value={name}
              maxLength={120}
              placeholder="e.g. Smoky Party Jollof & Chicken"
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="dish-description"
              className="mb-1.5 block text-xs font-semibold text-foreground/80"
            >
              Short description (optional)
            </label>
            <textarea
              id="dish-description"
              value={description}
              maxLength={300}
              rows={2}
              placeholder="Describe ingredients, portion or serving style…"
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass + " h-auto py-2.5"}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dish-price"
                className="mb-1.5 block text-xs font-semibold text-foreground/80"
              >
                Price (₦)
              </label>
              <input
                id="dish-price"
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label
                htmlFor="dish-category"
                className="mb-1.5 block text-xs font-semibold text-foreground/80"
              >
                Category
              </label>
              <select
                id="dish-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={fieldClass}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/8 p-3 text-xs font-medium text-destructive"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={quietButton}>
              Cancel
            </button>
            <button type="submit" disabled={save.isPending} className={primaryButton}>
              {save.isPending ? "Saving…" : "Save dish"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
