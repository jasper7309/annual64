import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";

interface Props {
  quantity: number;
  onChange: (next: number) => void;
  label: string;
  disabled?: boolean;
  /** Show an "Add" button while the quantity is zero. */
  addLabel?: string;
  className?: string;
}

export function QuantityStepper({ quantity, onChange, label, disabled = false, addLabel, className }: Props) {
  if (quantity === 0 && addLabel) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(1)}
        aria-label={`Add ${label}`}
        className={cn(
          "inline-flex h-10 items-center gap-1 rounded-full border border-secondary/25 bg-card px-4 text-sm font-semibold text-secondary transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
        {addLabel}
      </button>
    );
  }
  return (
    <div
      className={cn("inline-flex h-10 items-center rounded-full bg-secondary text-secondary-foreground", className)}
      role="group"
      aria-label={`Plates of ${label}`}
    >
      <button
        type="button"
        disabled={disabled || quantity <= 0}
        onClick={() => onChange(quantity - 1)}
        aria-label={`One less ${label}`}
        className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-secondary-foreground/15 disabled:opacity-40"
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span className="min-w-6 text-center text-sm font-bold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        disabled={disabled || quantity >= 50}
        onClick={() => onChange(quantity + 1)}
        aria-label={`One more ${label}`}
        className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-secondary-foreground/15 disabled:opacity-40"
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
