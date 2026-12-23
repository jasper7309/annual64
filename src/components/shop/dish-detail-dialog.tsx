import { useEffect, useState } from "react";
import { Minus, Plus, UtensilsCrossed } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export interface DishItem {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  photo_url: string | null;
}

interface DishDetailDialogProps {
  dish: DishItem | null;
  categoryName?: string | undefined;
  currentQuantity: number;
  closed: boolean;
  onSaveQuantity: (dishId: string, nextQuantity: number) => void;
  onClose: () => void;
}

export function DishDetailDialog({
  dish,
  categoryName,
  currentQuantity,
  closed,
  onSaveQuantity,
  onClose,
}: DishDetailDialogProps) {
  const [draftQty, setDraftQty] = useState(1);

  useEffect(() => {
    if (dish) {
      setDraftQty(currentQuantity > 0 ? currentQuantity : 1);
    }
  }, [dish, currentQuantity]);

  if (!dish) return null;

  const isEditing = currentQuantity > 0;
  const lineTotal = dish.price * draftQty;

  function confirm() {
    if (!dish || closed) return;
    onSaveQuantity(dish.id, draftQty);
    onClose();
  }

  return (
    <Dialog open={Boolean(dish)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-0 overflow-hidden rounded-3xl border border-border bg-card p-0 shadow-elevated sm:max-w-lg">
        {/* Large food photograph */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-tint-peach">
          {dish.photo_url ? (
            <img src={dish.photo_url} alt={dish.name} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center">
              <UtensilsCrossed className="size-14 text-muted-foreground/30" aria-hidden="true" />
            </div>
          )}
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1 text-xs font-semibold text-success shadow-card backdrop-blur-sm">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            Ready today
          </span>
        </div>

        <div className="p-5 sm:p-6">
          {categoryName ? (
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              {categoryName}
            </p>
          ) : null}

          <div className="mt-1 flex items-start justify-between gap-4">
            <DialogTitle className="font-display text-2xl font-semibold leading-tight text-foreground">
              {dish.name}
            </DialogTitle>
            <p className="shrink-0 pt-0.5 text-xl font-bold tabular-nums text-foreground">
              {formatNaira(dish.price)}
            </p>
          </div>

          <DialogDescription className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            {dish.description?.trim()
              ? dish.description
              : "Prepared fresh today in the ANNUAL 64 kitchen. Delivered warm to your door."}
          </DialogDescription>

          {/* Availability & ordering note */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-muted px-3 py-1 font-medium">Pay on delivery</span>
            <span className="rounded-full bg-muted px-3 py-1 font-medium">
              Per plate · {formatNaira(dish.price)}
            </span>
          </div>

          {/* Quantity & Add CTA */}
          <div className="mt-6 flex items-center gap-3 border-t border-border pt-5">
            <div
              role="group"
              aria-label={`Select quantity for ${dish.name}`}
              className="inline-flex h-12 shrink-0 items-center rounded-full border border-border bg-background p-1"
            >
              <button
                type="button"
                disabled={closed || draftQty <= (isEditing ? 0 : 1)}
                onClick={() => setDraftQty((q) => Math.max(isEditing ? 0 : 1, q - 1))}
                aria-label="Decrease quantity"
                className="flex size-10 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <span
                className="min-w-7 text-center text-sm font-bold tabular-nums"
                aria-live="polite"
              >
                {draftQty}
              </span>
              <button
                type="button"
                disabled={closed || draftQty >= 50}
                onClick={() => setDraftQty((q) => Math.min(50, q + 1))}
                aria-label="Increase quantity"
                className="flex size-10 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={closed}
              onClick={confirm}
              className={cn(
                "flex h-12 flex-1 cursor-pointer items-center justify-between gap-2 rounded-full px-5 text-sm font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
                draftQty === 0
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground shadow-card hover:bg-primary/90",
              )}
            >
              {closed ? (
                <span className="mx-auto">Shop is closed</span>
              ) : draftQty === 0 ? (
                <span className="mx-auto">Remove from cart</span>
              ) : (
                <>
                  <span>{isEditing ? "Update cart" : "Add to cart"}</span>
                  <span className="tabular-nums font-bold">{formatNaira(lineTotal)}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
