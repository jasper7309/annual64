import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bike, MapPin, Pencil, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  charcoalButton,
  fieldClass,
  primaryButton,
  quietButton,
} from "@/components/admin/admin-context";
import { OrderStatusBadge } from "@/components/shop/order-status-badge";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { supabase } from "@/integrations/supabase/client";
import { check, type AdminOrder, type Dish } from "@/lib/admin-queries";
import {
  formatNaira,
  NEXT_STATUS,
  normalizeNigerianPhone,
  ORDER_STATUSES,
  STATUS_LABEL,
  type OrderStatus,
} from "@/lib/ordering";
import { cn } from "@/lib/utils";

const NEXT_ACTION: Record<OrderStatus, string | null> = {
  received: "Confirm order",
  confirmed: "Send out for delivery",
  out_for_delivery: "Mark delivered",
  delivered: null,
  cancelled: null,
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
    mutationFn: async (
      work: () => PromiseLike<{ data: unknown; error: { message: string } | null }>,
    ) => check(await work()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
    onError: () => toast.error("That change didn't save. Please try again."),
  });
  const busy = change.isPending;

  const setStatus = (status: OrderStatus) =>
    change.mutate(() => supabase.from("orders").update({ status }).eq("id", order.id));

  function saveRider() {
    const name = riderName.trim();
    const phone = riderPhone.trim();
    if (name.length < 2 || name.length > 100) return void toast.error("Enter the rider's name.");
    const normalized = normalizeNigerianPhone(phone);
    if (!normalized) return void toast.error("Enter a valid phone number for the rider.");
    change.mutate(() =>
      supabase
        .from("orders")
        .update({ rider_name: name, rider_phone: normalized })
        .eq("id", order.id),
    );
  }

  function addItem() {
    const dish = dishes.find((d) => d.id === addDishId);
    if (!dish) return;
    const existing = order.order_items.find((i) => i.dish_id === dish.id);
    change.mutate(
      () =>
        existing
          ? supabase
              .from("order_items")
              .update({ quantity: Math.min(99, existing.quantity + 1) })
              .eq("id", existing.id)
          : supabase.from("order_items").insert({
              order_id: order.id,
              dish_id: dish.id,
              dish_name: dish.name,
              unit_price: dish.price,
              quantity: 1,
            }),
      { onSuccess: () => setAddDishId("") },
    );
  }

  const next = NEXT_STATUS[order.status];
  const finished = order.status === "delivered" || order.status === "cancelled";

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition-shadow hover:shadow-warm",
        order.status === "received" ? "border-primary/60 ring-1 ring-primary/15" : "border-border",
      )}
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-3 border-b border-border/70 bg-tint-oat/35 px-5 py-3.5">
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight text-foreground">
            Order #{order.order_number}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{orderTime(order.created_at)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      <div className="flex flex-1 flex-col p-5">
        {/* Customer */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{order.customer_name}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{order.customer_phone}</p>
          </div>
          <a
            href={`tel:${order.customer_phone}`}
            className={cn(charcoalButton, "h-9 shrink-0 px-3.5 text-xs")}
            aria-label={`Call ${order.customer_name}`}
          >
            <Phone className="size-3.5" aria-hidden="true" />
            Call
          </a>
        </div>

        {/* Address */}
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-2.5 text-xs leading-relaxed text-foreground/90">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0">
            {order.address}, <strong>{order.zone_name}</strong>
            <span className="block text-muted-foreground">Landmark: {order.landmark}</span>
          </span>
        </p>

        {/* Items */}
        <ul className="mt-4 divide-y divide-border/60 border-t border-border/70 text-sm">
          {order.order_items.map((item) => (
            <li key={item.id} className="py-2.5">
              <div className="flex justify-between gap-3">
                <span className="min-w-0 text-foreground">
                  <span className="font-bold tabular-nums">{item.quantity}×</span> {item.dish_name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {formatNaira(item.unit_price * item.quantity)}
                </span>
              </div>
              {editing ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-muted/70 p-2">
                  <QuantityStepper
                    quantity={item.quantity}
                    disabled={busy}
                    size="sm"
                    variant="subtle"
                    label={item.dish_name}
                    onChange={(q) => {
                      if (q < 1) return;
                      change.mutate(() =>
                        supabase.from("order_items").update({ quantity: q }).eq("id", item.id),
                      );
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
                      change.mutate(() =>
                        supabase
                          .from("order_items")
                          .update({
                            dish_id: dish.id,
                            dish_name: dish.name,
                            unit_price: dish.price,
                          })
                          .eq("id", item.id),
                      );
                    }}
                    className={cn(fieldClass, "h-9 min-w-0 flex-1 text-xs")}
                  >
                    <option value="">Replace with…</option>
                    {dishes
                      .filter((d) => d.id !== item.dish_id)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} — {formatNaira(d.price)}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy || order.order_items.length <= 1}
                    title={
                      order.order_items.length <= 1
                        ? "An order needs at least one item. Cancel the order instead."
                        : undefined
                    }
                    onClick={() =>
                      change.mutate(() => supabase.from("order_items").delete().eq("id", item.id))
                    }
                    aria-label={`Remove ${item.dish_name}`}
                    className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-background disabled:opacity-40"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        {editing ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="sr-only" htmlFor={`add-${order.id}`}>
              Add a dish
            </label>
            <select
              id={`add-${order.id}`}
              value={addDishId}
              onChange={(e) => setAddDishId(e.target.value)}
              className={cn(fieldClass, "h-10 min-w-0 flex-1 text-xs")}
            >
              <option value="">Add a dish…</option>
              {dishes.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {formatNaira(d.price)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy || !addDishId}
              onClick={addItem}
              className={quietButton}
            >
              Add
            </button>
          </div>
        ) : null}

        {/* Totals */}
        <dl className="mt-2 space-y-1 border-t border-border/70 pt-3 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatNaira(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <dt>Delivery fee</dt>
            <dd className="tabular-nums">{formatNaira(order.delivery_fee)}</dd>
          </div>
          <div className="flex justify-between pt-1 text-sm font-bold text-foreground">
            <dt>Total</dt>
            <dd className="text-primary tabular-nums">{formatNaira(order.total)}</dd>
          </div>
        </dl>

        {/* Rider display */}
        {order.rider_name && !editing ? (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-border/70 bg-tint-oat/40 px-3 py-2 text-xs">
            <Bike className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Rider: <strong>{order.rider_name}</strong>
              {order.rider_phone ? (
                <>
                  {" · "}
                  <a
                    href={`tel:${order.rider_phone}`}
                    className="font-semibold text-primary underline underline-offset-4 tabular-nums"
                  >
                    {order.rider_phone}
                  </a>
                </>
              ) : null}
            </span>
          </p>
        ) : null}

        {/* Edit Rider + Status */}
        {editing ? (
          <>
            <fieldset className="mt-4 space-y-2.5 rounded-xl border border-border bg-muted/30 p-3.5">
              <legend className="px-1 text-xs font-bold text-foreground">Assign rider</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`rider-name-${order.id}`}
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    Rider name
                  </label>
                  <input
                    id={`rider-name-${order.id}`}
                    value={riderName}
                    maxLength={100}
                    onChange={(e) => setRiderName(e.target.value)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor={`rider-phone-${order.id}`}
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    Rider phone
                  </label>
                  <input
                    id={`rider-phone-${order.id}`}
                    type="tel"
                    inputMode="tel"
                    value={riderPhone}
                    maxLength={20}
                    onChange={(e) => setRiderPhone(e.target.value)}
                    className={fieldClass}
                  />
                </div>
              </div>
              <button type="button" disabled={busy} onClick={saveRider} className={quietButton}>
                Save rider
              </button>
            </fieldset>

            <div className="mt-3">
              <label
                htmlFor={`status-${order.id}`}
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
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
          </>
        ) : null}

        {/* Actions */}
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          {next && !editing ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setStatus(next)}
              className={cn(primaryButton, "flex-1")}
            >
              {NEXT_ACTION[order.status]}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={cn(quietButton, editing && "flex-1")}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            {editing ? "Done editing" : "Edit"}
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
                  className={cn(
                    quietButton,
                    "border-destructive/40 text-destructive hover:bg-destructive/10",
                  )}
                >
                  Confirm cancel
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className={quietButton}
                >
                  Keep
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className={cn(quietButton, "text-destructive hover:bg-destructive/8")}
              >
                Cancel
              </button>
            )
          ) : null}
        </div>
      </div>
    </article>
  );
}
