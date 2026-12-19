import { formatNaira } from "@/lib/ordering";

interface Props {
  subtotal: number;
  baseFee: number;
  zone: { name: string; extra_fee: number } | null;
}

/** Subtotal, delivery fee (base + zone extra) and total. */
export function OrderSummary({ subtotal, baseFee, zone }: Props) {
  const fee = zone ? baseFee + zone.extra_fee : null;
  return (
    <dl className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <div className="flex justify-between gap-4">
        <dt>Subtotal</dt>
        <dd className="font-semibold tabular-nums">{formatNaira(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>
          Delivery fee
          <span className="block text-xs text-muted-foreground">
            {zone
              ? zone.extra_fee > 0
                ? `${formatNaira(baseFee)} + ${formatNaira(zone.extra_fee)} for ${zone.name}`
                : `Delivery to ${zone.name}`
              : `From ${formatNaira(baseFee)} — choose your zone`}
          </span>
        </dt>
        <dd className="font-semibold tabular-nums">{fee === null ? "—" : formatNaira(fee)}</dd>
      </div>
      <div className="flex justify-between gap-4 border-t border-border pt-3 text-base">
        <dt className="font-bold">Total</dt>
        <dd className="font-bold text-primary tabular-nums">
          {fee === null ? formatNaira(subtotal) : formatNaira(subtotal + fee)}
        </dd>
      </div>
      <p className="text-xs text-muted-foreground">Pay on delivery. No online payment needed.</p>
    </dl>
  );
}

export function ZoneSelect({
  zones,
  value,
  onChange,
  baseFee,
  invalid = false,
}: {
  zones: ReadonlyArray<{ id: string; name: string; extra_fee: number }>;
  value: string | null;
  onChange: (id: string | null) => void;
  baseFee: number;
  invalid?: boolean;
}) {
  return (
    <select
      id="zone"
      name="zone"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      aria-invalid={invalid}
      className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden aria-invalid:border-destructive"
    >
      <option value="">Choose your area</option>
      {zones.map((z) => (
        <option key={z.id} value={z.id}>
          {z.name} — {formatNaira(baseFee + z.extra_fee)} delivery
        </option>
      ))}
    </select>
  );
}
