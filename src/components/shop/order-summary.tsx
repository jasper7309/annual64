import { ChevronDown, MapPin, ShieldCheck } from "lucide-react";

import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

interface Props {
  subtotal: number;
  baseFee: number;
  zone: { name: string; extra_fee: number } | null;
  className?: string;
}

/** Clean subtotal, delivery fee (base + zone extra) and total card. */
export function OrderSummary({ subtotal, baseFee, zone, className }: Props) {
  const fee = zone ? baseFee + zone.extra_fee : null;
  const total = fee === null ? null : subtotal + fee;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-card",
        className,
      )}
    >
      <dl className="divide-y divide-border/70">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <dt className="text-sm text-muted-foreground">Subtotal</dt>
          <dd className="text-sm font-semibold tabular-nums text-foreground">
            {formatNaira(subtotal)}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3.5">
          <dt className="min-w-0">
            <p className="text-sm text-muted-foreground">Delivery fee</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground/80">
              <MapPin className="size-3 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                {zone
                  ? zone.extra_fee > 0
                    ? `${formatNaira(baseFee)} base + ${formatNaira(zone.extra_fee)} (${zone.name})`
                    : `Flat rate to ${zone.name}`
                  : `From ${formatNaira(baseFee)} — select your area`}
              </span>
            </p>
          </dt>
          <dd className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
            {fee === null ? "—" : formatNaira(fee)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 bg-tint-oat/60 px-5 py-4">
          <dt className="text-sm font-bold text-foreground">Total</dt>
          <dd className="text-xl font-bold tabular-nums text-foreground">
            {total === null ? formatNaira(subtotal) : formatNaira(total)}
          </dd>
        </div>
      </dl>
      <div className="flex items-center justify-center gap-2 border-t border-border/70 bg-background/60 px-4 py-2.5 text-xs font-medium text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
        <span>Pay on delivery · No online payment needed</span>
      </div>
    </div>
  );
}

export function ZoneSelect({
  zones,
  value,
  onChange,
  baseFee,
  invalid = false,
  id = "zone",
}: {
  zones: ReadonlyArray<{ id: string; name: string; extra_fee: number }>;
  value: string | null;
  onChange: (id: string | null) => void;
  baseFee: number;
  invalid?: boolean;
  id?: string;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        name="zone"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        aria-invalid={invalid}
        className={cn(
          "h-12 w-full appearance-none rounded-xl border bg-card pr-10 pl-3.5 text-sm font-medium text-foreground transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none",
          invalid
            ? "border-destructive text-destructive"
            : "border-input hover:border-foreground/30",
        )}
      >
        <option value="">Choose your delivery zone</option>
        {zones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.name} — {formatNaira(baseFee + z.extra_fee)} delivery
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}
