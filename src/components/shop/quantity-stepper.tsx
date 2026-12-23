import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";

interface Props {
  quantity: number;
  onChange: (next: number) => void;
  label: string;
  disabled?: boolean;
  /** Show an "Add" button while the quantity is zero. */
  addLabel?: string;
  variant?: "charcoal" | "primary" | "subtle";
  size?: "sm" | "md";
  className?: string;
}

export function QuantityStepper({
  quantity,
  onChange,
  label,
  disabled = false,
  addLabel,
  variant = "charcoal",
  size = "md",
  className,
}: Props) {
  const height = size === "sm" ? "h-8" : "h-9";
  const btnSize = size === "sm" ? "size-8" : "size-9";

  if (quantity === 0 && addLabel) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onChange(1);
        }}
        aria-label={`Add ${label}`}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-3.5 text-xs font-semibold transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45",
          height,
          variant === "primary"
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : variant === "subtle"
              ? "border border-border bg-card text-foreground hover:border-charcoal hover:bg-charcoal hover:text-charcoal-foreground"
              : "bg-charcoal text-charcoal-foreground hover:bg-primary",
          className,
        )}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        <span>{addLabel}</span>
      </button>
    );
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full shadow-card",
        height,
        variant === "primary"
          ? "bg-primary text-primary-foreground"
          : variant === "subtle"
            ? "border border-border bg-card text-foreground"
            : "bg-charcoal text-charcoal-foreground",
        className,
      )}
      role="group"
      aria-label={`Quantity of ${label}`}
    >
      <button
        type="button"
        disabled={disabled || quantity <= 0}
        onClick={() => onChange(quantity - 1)}
        aria-label={`Remove one ${label}`}
        className={cn(
          "flex cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-35",
          btnSize,
          variant === "subtle" ? "hover:bg-muted" : "hover:bg-white/15 active:bg-white/25",
        )}
      >
        <Minus className="size-3.5" aria-hidden="true" />
      </button>
      <span
        className="min-w-5 text-center text-xs font-bold tabular-nums"
        aria-live="polite"
        aria-label={`${quantity}`}
      >
        {quantity}
      </span>
      <button
        type="button"
        disabled={disabled || quantity >= 50}
        onClick={() => onChange(quantity + 1)}
        aria-label={`Add one more ${label}`}
        className={cn(
          "flex cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-35",
          btnSize,
          variant === "subtle" ? "hover:bg-muted" : "hover:bg-white/15 active:bg-white/25",
        )}
      >
        <Plus className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
