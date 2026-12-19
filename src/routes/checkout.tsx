import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { z } from "zod";

import { OrderSummary, ZoneSelect } from "@/components/shop/order-summary";
import { ClosedNotice, LoadFailed, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { BUSINESS_SLUG } from "@/config/business";
import { useCart } from "@/hooks/use-cart";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { supabase } from "@/integrations/supabase/client";
import { cartSubtotal, checkoutSchema, formatNaira, orderErrorMessage } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/checkout")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Checkout — ANNUAL 64" },
      { name: "description", content: "Tell us where to deliver your order. Pay on delivery." },
      { property: "og:title", content: "Checkout — ANNUAL 64" },
      { property: "og:description", content: "Tell us where to deliver your order. Pay on delivery." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
  errorComponent: CheckoutError,
  notFoundComponent: () => <LoadFailed onRetry={() => window.location.reload()} />,
});

function CheckoutError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <LoadFailed
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

const placedSchema = z.object({ tracking_token: z.string().uuid(), order_number: z.number() });
type Field = "name" | "phone" | "zoneId" | "address" | "landmark";

const inputClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden aria-invalid:border-destructive";

function CheckoutPage() {
  const { business, menu, zones } = useShopData(Route.useLoaderData());
  const state = useShopState(business);
  const cart = useCart();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);

  const ready = new Map(menu.dishes.map((d) => [d.id, d]));
  const lines = Object.keys(cart.items).flatMap((id) => {
    const dish = ready.get(id);
    return dish ? [{ ...dish, quantity: cart.items[id] ?? 0 }] : [];
  });
  const goneCount = Object.keys(cart.items).length - lines.length;
  const subtotal = cartSubtotal(lines);
  const zone = zones.find((z) => z.id === cart.zoneId) ?? null;
  const closed = state !== null && state !== "open";

  const place = useMutation({
    mutationFn: async (values: z.infer<typeof checkoutSchema>) => {
      const { data, error } = await supabase.rpc("place_order", {
        _business_slug: BUSINESS_SLUG,
        _customer_name: values.name,
        _customer_phone: values.phone,
        _zone_id: values.zoneId,
        _address: values.address,
        _landmark: values.landmark,
        _items: lines.map((l) => ({ dish_id: l.id, quantity: l.quantity })),
      });
      if (error) throw new Error(error.message);
      return placedSchema.parse(data);
    },
    onSuccess: async (placed) => {
      cart.completeOrder(placed.tracking_token);
      await navigate({ to: "/order/$token", params: { token: placed.tracking_token }, replace: true });
    },
    onError: (error) => setFailure(orderErrorMessage(error.message)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const parsed = checkoutSchema.safeParse({ name, phone, zoneId: cart.zoneId ?? "", address, landmark });
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !(field in next)) next[field as Field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    place.mutate(parsed.data);
  }

  if (lines.length === 0 && !place.isPending && !place.isSuccess) {
    return (
      <div className="min-h-screen bg-background">
        <PageHeader title="Checkout" backTo="/cart" />
        <PageBody>
          <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
            <h2 className="text-xl font-bold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-muted-foreground">Add a dish before checking out.</p>
            <Link
              to="/"
              className="mt-5 inline-flex h-12 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground"
            >
              See the menu
            </Link>
          </div>
        </PageBody>
      </div>
    );
  }

  const blocked = closed || goneCount > 0;

  return (
    <div className="min-h-screen bg-background pb-10">
      <PageHeader title="Checkout" backTo="/cart" />
      <PageBody>
        <form onSubmit={submit} noValidate className="space-y-5">
          <ClosedNotice business={business} state={state} />
          {goneCount > 0 ? (
            <p role="alert" className="rounded-2xl border border-orange bg-accent p-4 text-sm font-semibold">
              Some dishes in your cart are no longer available.{" "}
              <Link to="/cart" className="text-primary underline underline-offset-4">
                Update your cart
              </Link>
            </p>
          ) : null}

          <FieldRow id="name" label="Your name" error={errors.name}>
            <input
              id="name"
              name="name"
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(errors.name)}
              className={inputClass}
            />
          </FieldRow>
          <FieldRow id="phone" label="Phone number" hint="The kitchen will call this number." error={errors.phone}>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0803 000 0000"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(errors.phone)}
              className={inputClass}
            />
          </FieldRow>
          <FieldRow id="zone" label="Delivery zone" error={errors.zoneId}>
            <ZoneSelect
              zones={zones}
              value={zone?.id ?? null}
              onChange={cart.setZone}
              baseFee={business.base_delivery_fee}
              invalid={Boolean(errors.zoneId)}
            />
          </FieldRow>
          <FieldRow id="address" label="Street address" error={errors.address}>
            <input
              id="address"
              name="address"
              autoComplete="street-address"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              aria-invalid={Boolean(errors.address)}
              className={inputClass}
            />
          </FieldRow>
          <FieldRow id="landmark" label="Landmark" hint="For example: opposite the mosque, blue gate." error={errors.landmark}>
            <input
              id="landmark"
              name="landmark"
              maxLength={200}
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              aria-invalid={Boolean(errors.landmark)}
              className={inputClass}
            />
          </FieldRow>

          <section aria-labelledby="summary-heading" className="space-y-3">
            <h2 id="summary-heading" className="text-lg font-bold">
              Your order
            </h2>
            <ul className="space-y-1.5 text-sm">
              {lines.map((l) => (
                <li key={l.id} className="flex justify-between gap-4">
                  <span className="min-w-0">
                    {l.quantity} × {l.name}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatNaira(l.price * l.quantity)}</span>
                </li>
              ))}
            </ul>
            <OrderSummary subtotal={subtotal} baseFee={business.base_delivery_fee} zone={zone} />
          </section>

          {failure ? (
            <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/8 p-4 text-sm font-semibold text-destructive">
              {failure}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={blocked || place.isPending || place.isSuccess}
            className="flex h-14 w-full items-center justify-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            {place.isPending || place.isSuccess
              ? "Sending your order…"
              : closed
                ? "Closed — ordering is paused"
                : "Place order · pay on delivery"}
          </button>
        </form>
      </PageBody>
    </div>
  );
}

function FieldRow({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
