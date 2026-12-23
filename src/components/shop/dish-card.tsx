import { UtensilsCrossed } from "lucide-react";

import type { DishItem } from "@/components/shop/dish-detail-dialog";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

const TINTS = ["bg-tint-peach", "bg-tint-oat", "bg-tint-sage"] as const;

interface DishCardProps {
  dish: DishItem;
  quantity: number;
  closed: boolean;
  priority?: boolean;
  tintIndex?: number;
  onQuantityChange: (next: number) => void;
  onInspect: (dish: DishItem) => void;
  compact?: boolean;
}

export function DishCard({
  dish,
  quantity,
  closed,
  priority = false,
  tintIndex = 0,
  onQuantityChange,
  onInspect,
  compact = false,
}: DishCardProps) {
  const tintClass = TINTS[tintIndex % TINTS.length];

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-warm",
        quantity > 0 ? "border-primary/40 shadow-card" : "border-border shadow-card",
      )}
    >
      {/* Clickable photo & text area to open details */}
      <button
        type="button"
        onClick={() => onInspect(dish)}
        className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Food image */}
        <div
          className={cn(
            "relative w-full overflow-hidden",
            compact ? "aspect-[5/4]" : "aspect-[4/3]",
            tintClass,
          )}
        >
          {dish.photo_url ? (
            <img
              src={dish.photo_url}
              alt={dish.name}
              width={480}
              height={360}
              {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
              className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <UtensilsCrossed className="size-10 text-muted-foreground/30" aria-hidden="true" />
            </div>
          )}

          {quantity > 0 ? (
            <span
              aria-label={`${quantity} in cart`}
              className="absolute top-2.5 right-2.5 inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground shadow-card tabular-nums"
            >
              {quantity}
            </span>
          ) : null}
        </div>

        {/* Copy */}
        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          <h3 className="font-sans text-sm font-semibold leading-snug text-foreground line-clamp-2 sm:text-[15px]">
            {dish.name}
          </h3>
          {dish.description ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
              {dish.description}
            </p>
          ) : null}
        </div>
      </button>

      {/* Price + tactile add control */}
      <div className="mt-auto flex items-center justify-between gap-2 px-3.5 pb-3.5 pt-0.5 sm:px-4 sm:pb-4">
        <p className="text-sm font-bold tabular-nums text-foreground sm:text-base">
          {formatNaira(dish.price)}
        </p>
        <QuantityStepper
          quantity={quantity}
          onChange={onQuantityChange}
          label={dish.name}
          addLabel="Add"
          size="sm"
          variant={quantity > 0 ? "primary" : "charcoal"}
          disabled={closed}
        />
      </div>
    </article>
  );
}
