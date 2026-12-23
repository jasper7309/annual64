import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { z } from "zod";

import { ZoneSelect } from "@/components/shop/order-summary";
import { ClosedNotice, LoadFailed, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { BUSINESS_SLUG } from "@/config/business";
import { useCart } from "@/hooks/use-cart";
import { useSavedAddress } from "@/hooks/use-saved-address";
import { useShopData, useShopState } from "@/hooks/use-shop";
import { supabase } from "@/integrations/supabase/client";
import { cartSubtotal, checkoutSchema, formatNaira, orderErrorMessage } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Checkout — ANNUAL 64" },
      { name: "description", content: "Tell us where to deliver your order. Pay on delivery." },
      { property: "og:title", content: "Checkout — ANNUAL 64" },
      {
        property: "og:description",
        content: "Tell us where to deliver your order. Pay on delivery.",
      },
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
  "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/20";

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

  const saved = useSavedAddress();
  const savedAddress = saved.address;
  const { zoneId: cartZoneId, setZone } = cart;
  const [prefilled, setPrefilled] = useState(false);
  const [rememberChoice, setRememberChoice] = useState<boolean | null>(null);
  const remember = rememberChoice ?? !savedAddress;

  useEffect(() => {
    if (prefilled || !savedAddress) return;
    setPrefilled(true);
    setName((v) => v || savedAddress.name);
    setPhone((v) => v || savedAddress.phone);
    setAddress((v) => v || savedAddress.address);
    setLandmark((v) => v || savedAddress.landmark);
    if (!cartZoneId && savedAddress.zoneId) setZone(savedAddress.zoneId);
  }, [prefilled, savedAddress, cartZoneId, setZone]);

  const ready = new Map(menu.dishes.map((d) => [d.id, d]));
  const lines = Object.keys(cart.items).flatMap((id) => {
    const dish = ready.get(id);
    return dish ? [{ ...dish, quantity: cart.items[id] ?? 0 }] : [];
  });
  const goneCount = Object.keys(cart.items).length - lines.length;
  const subtotal = cartSubtotal(lines);
  const zone = zones.find((z) => z.id === cart.zoneId) ?? null;
  const deliveryCost = zone ? business.base_delivery_fee + zone.extra_fee : null;
  const total = deliveryCost === null ? subtotal : subtotal + deliveryCost;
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
      if (remember) {
        await saved
          .save({
            name: values.name,
            phone: values.phone,
            zoneId: values.zoneId,
            address: values.address,
            landmark: values.landmark,
          })
          .catch(() => undefined);
      }
      return placedSchema.parse(data);
    },
    onSuccess: async (placed) => {
      cart.completeOrder(placed.tracking_token);
      await navigate({
        to: "/order/$token",
        params: { token: placed.tracking_token },
        replace: true,
      });
    },
    onError: (error) => setFailure(orderErrorMessage(error.message)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const parsed = checkoutSchema.safeParse({
      name,
      phone,
      zoneId: cart.zoneId ?? "",
      address,
      landmark,
    });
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
        <PageHeader title="Checkout" backTo="/cart" wide />
        <PageBody wide>
          <div className="rounded-3xl border border-dashed border-border bg-card/70 px-6 py-20 text-center">
            <h2 className="font-display text-2xl font-semibold text-foreground">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Add a dish from today's menu before checking out.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-charcoal px-7 text-sm font-semibold text-charcoal-foreground hover:bg-primary"
            >
              Browse menu
            </Link>
          </div>
        </PageBody>
      </div>
    );
  }

  const blocked = closed || goneCount > 0;

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader title="Checkout" subtitle="Complete your delivery details" backTo="/cart" wide />

      <PageBody wide>
        <form onSubmit={submit} noValidate className="space-y-5">
          <ClosedNotice business={business} state={state} />

          {goneCount > 0 ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-orange/40 bg-orange/10 p-4"
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <p className="text-sm text-foreground">
                Some dishes in your cart are no longer available.{" "}
                <Link to="/cart" className="font-bold text-primary underline underline-offset-4">
                  Update your cart
                </Link>
              </p>
            </div>
          ) : null}

          {prefilled ? (
            <div className="flex items-start gap-3 rounded-2xl border border-success/25 bg-success/8 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Saved address filled in for you
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Delivering somewhere else today? Simply update any field below.
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
            {/* Left column: form sections */}
            <div className="space-y-5">
              {/* A. Customer information */}
              <SectionCard
                step="1"
                icon={<User className="size-4" aria-hidden="true" />}
                title="Customer information"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <FieldRow id="name" label="Full name" error={errors.name}>
                    <input
                      id="name"
                      name="name"
                      autoComplete="name"
                      placeholder="Adaeze Okafor"
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-invalid={Boolean(errors.name)}
                      className={inputClass}
                    />
                  </FieldRow>
                  <FieldRow
                    id="phone"
                    label="Nigerian phone number"
                    hint="The kitchen calls this to confirm."
                    error={errors.phone}
                  >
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
                </div>
              </SectionCard>

              {/* B. Delivery information */}
              <SectionCard
                step="2"
                icon={<MapPin className="size-4" aria-hidden="true" />}
                title="Delivery information"
              >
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
                    placeholder="House number and street name"
                    maxLength={300}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    aria-invalid={Boolean(errors.address)}
                    className={inputClass}
                  />
                </FieldRow>
                <FieldRow
                  id="landmark"
                  label="Closest landmark"
                  hint="Helps your rider find you faster — e.g. opposite the mosque, blue gate."
                  error={errors.landmark}
                >
                  <input
                    id="landmark"
                    name="landmark"
                    placeholder="e.g. Beside the pharmacy, black gate"
                    maxLength={200}
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    aria-invalid={Boolean(errors.landmark)}
                    className={inputClass}
                  />
                </FieldRow>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-background/70 px-4 py-3 transition-colors hover:bg-muted/60">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRememberChoice(e.target.checked)}
                    className="size-4.5 shrink-0 accent-primary"
                  />
                  <span className="text-sm font-medium text-foreground">
                    {savedAddress
                      ? "Update my saved delivery address"
                      : "Save this delivery address for next time"}
                  </span>
                </label>
              </SectionCard>

              {/* C. Payment */}
              <SectionCard
                step="3"
                icon={<Banknote className="size-4" aria-hidden="true" />}
                title="Payment method"
              >
                <div className="space-y-3">
                  {/* Active: Pay on delivery */}
                  <div className="flex items-start gap-3.5 rounded-xl border-2 border-charcoal bg-tint-oat/50 p-4">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-charcoal text-charcoal-foreground">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-foreground">Pay on delivery</p>
                        <span className="rounded-full bg-success/12 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                          Active
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        Pay your rider when your food arrives at your door. No card or online
                        payment required.
                      </p>
                    </div>
                  </div>

                  {/* Prepared slot for Paystack (honestly disabled, not pretending to process) */}
                  <div
                    aria-disabled="true"
                    className="flex items-start gap-3.5 rounded-xl border border-dashed border-border bg-muted/40 p-4 opacity-75"
                  >
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                      <CreditCard className="size-3" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground/80">
                          Card / Transfer (Paystack)
                        </p>
                        <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border">
                          Coming soon
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        Online payments via Paystack aren't enabled yet. Please use Pay on delivery
                        for now.
                      </p>
                    </div>
                  </div>
                </div>
              </SectionCard>
            </div>

            {/* Right column: Sticky Order Summary & Submit */}
            <aside className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                <div className="border-b border-border/70 bg-tint-oat/40 px-5 py-3.5">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Order summary
                  </h2>
                </div>

                <ul className="divide-y divide-border/70">
                  {lines.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="size-10 shrink-0 overflow-hidden rounded-lg bg-tint-peach">
                          {l.photo_url ? (
                            <img
                              src={l.photo_url}
                              alt=""
                              width={40}
                              height={40}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <UtensilsCrossed
                                className="size-4 text-muted-foreground/30"
                                aria-hidden="true"
                              />
                            </div>
                          )}
                        </div>
                        <span className="min-w-0 text-sm text-foreground">
                          <span className="font-bold tabular-nums">{l.quantity}×</span>{" "}
                          <span className="line-clamp-1 inline">{l.name}</span>
                        </span>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                        {formatNaira(l.price * l.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="divide-y divide-border/70 border-t border-border/70 text-sm">
                  <div className="flex items-center justify-between gap-4 px-5 py-3">
                    <dt className="text-muted-foreground">Subtotal</dt>
                    <dd className="font-semibold tabular-nums text-foreground">
                      {formatNaira(subtotal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3">
                    <dt className="text-muted-foreground">
                      Delivery fee{zone ? ` (${zone.name})` : ""}
                    </dt>
                    <dd className="font-semibold tabular-nums text-foreground">
                      {deliveryCost === null ? "Select zone" : formatNaira(deliveryCost)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 bg-tint-oat/60 px-5 py-4">
                    <dt className="font-bold text-foreground">Total to pay</dt>
                    <dd className="text-xl font-bold tabular-nums text-primary">
                      {formatNaira(total)}
                    </dd>
                  </div>
                </dl>
              </div>

              {failure ? (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/8 p-4"
                >
                  <AlertTriangle
                    className="mt-0.5 size-5 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-destructive">{failure}</p>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={blocked || place.isPending || place.isSuccess}
                className={cn(
                  "flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all active:scale-[0.98]",
                  blocked || place.isPending || place.isSuccess
                    ? "cursor-not-allowed bg-muted text-muted-foreground"
                    : "bg-primary text-primary-foreground shadow-elevated hover:bg-primary/90",
                )}
              >
                {place.isPending || place.isSuccess ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Sending your order…
                  </>
                ) : closed ? (
                  "Closed — ordering is paused"
                ) : (
                  <>
                    <span>Place order · {formatNaira(total)}</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
                Pay on delivery · Live tracking link generated immediately
              </p>
            </aside>
          </div>
        </form>
      </PageBody>
    </div>
  );
}

function SectionCard({
  step,
  icon,
  title,
  children,
}: {
  step: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="flex items-center gap-2.5 border-b border-border/70 bg-tint-oat/35 px-5 py-3.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-charcoal text-[11px] font-bold text-charcoal-foreground tabular-nums">
          {step}
        </span>
        <span className="text-primary">{icon}</span>
        <h2 className="font-sans text-sm font-bold text-foreground">{title}</h2>
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </section>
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
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold tracking-wide text-foreground/80"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
