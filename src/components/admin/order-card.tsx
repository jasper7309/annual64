import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bike, MapPin, Pencil, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { fieldClass, primaryButton, quietButton } from "@/components/admin/admin-context";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { supabase } from "@/integrations/supabase/client";
import { check, type AdminOrder, type Dish } from "@/lib/admin-queries";
import { formatNaira, NEXT_STATUS, normalizeNigerianPhone, ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/ordering";
import { cn } from "@/lib/utils";

const NEXT_ACTION: Record<OrderStatus, string | null> = {
  received: "Confirm order",
  confirmed: "Send out for delivery",
  out_for_delivery: "Mark delivered",
  delivered: null,
  cancelled: null,
};

const BADGE: Record<OrderStatus, string> = {
  received: "bg-primary text-primary-foreground",
  confirmed: "bg-orange text-orange-foreground",
  out_for_delivery: "bg-foreground text-background",
  delivered: "bg-success text-success-foreground",
  cancelled: "bg-muted text-muted-foreground",
};

function orderTime(iso: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function OrderCard({ order, dishes }: { order: AdminOrder; dishes: Dish[] }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [riderName, setRiderName] = useState(order.rider_name ?? "");
  const [riderPhone, setRiderPhone] = useState(order.rider_phone ?? "");
  const [addDishId, setAddDishId] = useState("");

  const change = useMutation({
    mutationFn: async (work: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) => check(await work()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
    onError: () => toast.error("That change didn't save. Please try again."),
  });
  const busy = change.isPending;

  const setStatus = (status: OrderStatus) =>
    change.mutate(() => supabase.from("orders").update({ status }).eq("id", order.id), {
      onSuccess: () => toast.success(`Order #${order.order_number}: ${STATUS_LABEL[status]}`),
    });

  function saveRider() {
    const name = riderName.trim();
    const phone = riderPhone.trim();
    if (name.length < 2 || name.length > 100) return void toast.error("Enter the rider's name.");
    const normalized = normalizeNigerianPhone(phone);
    if (!normalized) return void toast.error("Enter a valid phone number for the rider.");
    change.mutate(() => supabase.from("orders").update({ rider_name: name, rider_phone: normalized }).eq("id", order.id), {
      onSuccess: () => toast.success("Rider assigned"),
    });
  }

  function addItem() {
    const dish = dishes.find((d) => d.id === addDishId);
    if (!dish) return;
    const existing = order.order_items.find((i) => i.dish_id === dish.id);
    change.mutate(
      () =>
        existing
          ? supabase.from("order_items").update({ quantity: Math.min(99, existing.quantity + 1) }).eq("id", existing.id)
          : supabase.from("order_items").insert({ order_id: order.id, dish_id: dish.id, dish_name: dish.name, unit_price: dish.price, quantity: 1 }),
      { onSuccess: () => setAddDishId("") },
    );
  }

  const next = NEXT_STATUS[order.status];
  const finished = order.status === "delivered" || order.status === "cancelled";

  return (
    <article className={cn("rounded-2xl border bg-card p-4 shadow-warm", order.status === "received" ? "border-2 border-primary" : "border-border")}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sans text-lg font-extrabold">Order #{order.order_number}</h2>
        <span className={cn("rounded-full px-3 py-1 text-xs font-bold", BADGE[order.status])}>{STATUS_LABEL[order.status]}</span>
      </header>
      <p className="text-xs text-muted-foreground">{orderTime(order.created_at)}</p>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold">{order.customer_name}</p>
          <p className="text-sm text-muted-foreground">{order.customer_phone}</p>
        </div>
        <a href={`tel:${order.customer_phone}`} className={cn(primaryButton, "shrink-0")} aria-label={`Call ${order.customer_name}`}>
          <Phone className="size-4" aria-hidden="true" />
          Call
        </a>
      </div>
      <p className="mt-3 flex gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden="true" />
        <span className="min-w-0">
          {order.address}, <strong>{order.zone_name}</strong>
          <span className="block text-muted-foreground">Landmark: {order.landmark}</span>
        </span>
      </p>

      <ul className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id}>
            <div className="flex justify-between gap-4">
              <span className="min-w-0 font-medium">
                {item.quantity} × {item.dish_name}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatNaira(item.unit_price * item.quantity)}</span>
            </div>
            {editing ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-muted p-2">
                <QuantityStepper
                  quantity={item.quantity}
                  disabled={busy}
                  label={item.dish_name}
                  onChange={(q) => {
                    if (q < 1) return;
                    change.mutate(() => supabase.from("order_items").update({ quantity: q }).eq("id", item.id));
                  }}
                />
                <label className="sr-only" htmlFor={`replace-${item.id}`}>
                  Replace {item.dish_name} with
                </label>
                <select
                  id={`replace-${item.id}`}
                  value=""
                  disabled={busy}
                  onChange={(e) => {
                    const dish = dishes.find((d) => d.id === e.target.value);
                    if (!dish) return;
                    change.mutate(
                      () => supabase.from("order_items").update({ dish_id: dish.id, dish_name: dish.name, unit_price: dish.price }).eq("id", item.id),
                      { onSuccess: () => toast.success(`Replaced with ${dish.name}`) },
                    );
                  }}
                  className={cn(fieldClass, "h-10 min-w-0 flex-1 text-sm")}
                >
                  <option value="">Replace with…</option>
                  {dishes.filter((d) => d.id !== item.dish_id).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} — {formatNaira(d.price)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || order.order_items.length <= 1}
                  title={order.order_items.length <= 1 ? "An order needs at least one item. Cancel the order instead." : undefined}
                  onClick={() => change.mutate(() => supabase.from("order_items").delete().eq("id", item.id))}
                  aria-label={`Remove ${item.dish_name}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-destructive hover:bg-background disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {editing ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor={`add-${order.id}`}>
            Add a dish
          </label>
          <select id={`add-${order.id}`} value={addDishId} onChange={(e) => setAddDishId(e.target.value)} className={cn(fieldClass, "min-w-0 flex-1 text-sm")}>
            <option value="">Add a dish…</option>
            {dishes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} — {formatNaira(d.price)}
              </option>
            ))}
          </select>
          <button type="button" disabled={busy || !addDishId} onClick={addItem} className={quietButton}>
            Add
          </button>
        </div>
      ) : null}

      <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd className="tabular-nums">{formatNaira(order.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Delivery fee</dt>
          <dd className="tabular-nums">{formatNaira(order.delivery_fee)}</dd>
        </div>
        <div className="flex justify-between text-base font-extrabold">
          <dt>Total</dt>
          <dd className="text-primary tabular-nums">{formatNaira(order.total)}</dd>
        </div>
      </dl>

      {order.rider_name && !editing ? (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <Bike className="size-4 shrink-0 text-orange" aria-hidden="true" />
          Rider: <strong>{order.rider_name}</strong>
          {order.rider_phone ? (
            <a href={`tel:${order.rider_phone}`} className="font-semibold text-primary underline underline-offset-4">
              {order.rider_phone}
            </a>
          ) : null}
        </p>
      ) : null}

      {editing ? (
        <fieldset className="mt-4 space-y-2 rounded-xl border border-border p-3">
          <legend className="px-1 text-sm font-bold">Rider</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor={`rider-name-${order.id}`} className="mb-1 block text-xs font-semibold">
                Rider name
              </label>
              <input id={`rider-name-${order.id}`} value={riderName} maxLength={100} onChange={(e) => setRiderName(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label htmlFor={`rider-phone-${order.id}`} className="mb-1 block text-xs font-semibold">
                Rider phone
              </label>
              <input id={`rider-phone-${order.id}`} type="tel" inputMode="tel" value={riderPhone} maxLength={20} onChange={(e) => setRiderPhone(e.target.value)} className={fieldClass} />
            </div>
          </div>
          <button type="button" disabled={busy} onClick={saveRider} className={quietButton}>
            Save rider
          </button>
        </fieldset>
      ) : null}

      {editing ? (
        <div className="mt-4">
          <label htmlFor={`status-${order.id}`} className="mb-1 block text-xs font-semibold">
            Order status
          </label>
          <select
            id={`status-${order.id}`}
            value={order.status}
            disabled={busy}
            onChange={(e) => {
              const status = ORDER_STATUSES.find((s) => s === e.target.value);
              if (status) setStatus(status);
            }}
            className={fieldClass}
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {next && !editing ? (
          <button type="button" disabled={busy} onClick={() => setStatus(next)} className={cn(primaryButton, "flex-1")}>
            {NEXT_ACTION[order.status]}
          </button>
        ) : null}
        <button type="button" onClick={() => setEditing((v) => !v)} className={cn(quietButton, editing && "flex-1")}>
          <Pencil className="size-4" aria-hidden="true" />
          {editing ? "Done" : "Edit"}
        </button>
        {!finished && !editing ? (
          confirmCancel ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmCancel(false);
                  setStatus("cancelled");
                }}
                className={cn(quietButton, "border-destructive text-destructive")}
              >
                Yes, cancel order
              </button>
              <button type="button" onClick={() => setConfirmCancel(false)} className={quietButton}>
                Keep
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmCancel(true)} className={cn(quietButton, "text-destructive")}>
              Cancel order
            </button>
          )
        ) : null}
      </div>
    </article>
  );
}
