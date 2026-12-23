import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  LogOut,
  MapPin,
  ShieldCheck,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";

import { ZoneSelect } from "@/components/shop/order-summary";
import { LoadFailed, MobileBottomNav, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useSavedAddress } from "@/hooks/use-saved-address";
import { useShopData } from "@/hooks/use-shop";
import { checkoutSchema, plateCount } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/account")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Account & saved address — ANNUAL 64" },
      {
        name: "description",
        content: "Save your delivery address so you don't type it every time you order.",
      },
      { property: "og:title", content: "Account & saved address — ANNUAL 64" },
      {
        property: "og:description",
        content: "Save your delivery address so you don't type it every time you order.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
  errorComponent: AccountError,
  notFoundComponent: () => <LoadFailed onRetry={() => window.location.reload()} />,
});

function AccountError({ reset }: ErrorComponentProps) {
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

type Field = "name" | "phone" | "zoneId" | "address" | "landmark";
const inputClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground transition-colors hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none aria-invalid:border-destructive";

function AccountPage() {
  const { business, zones } = useShopData(Route.useLoaderData());
  const { session, loading, signOut } = useAuth();
  const cart = useCart();
  const saved = useSavedAddress();
  const savedAddress = saved.address;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded || !savedAddress) return;
    setLoaded(true);
    setName(savedAddress.name);
    setPhone(savedAddress.phone);
    setZoneId(savedAddress.zoneId);
    setAddress(savedAddress.address);
    setLandmark(savedAddress.landmark);
  }, [loaded, savedAddress]);

  const zone = zones.find((z) => z.id === zoneId) ?? null;
  const cartCount = plateCount(Object.values(cart.items).map((quantity) => ({ quantity })));

  const initials = (savedAddress?.name || session?.user.email || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse({
      name,
      phone,
      zoneId: zone?.id ?? "",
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
    setBusy(true);
    try {
      await saved.save(parsed.data);
      setLoaded(true);
      toast.success("Delivery address saved");
    } catch {
      toast.error(
        "Saved on this phone, but we couldn't save it to your account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background pb-28 md:pb-14">
      <PageHeader title="Account" subtitle="Your profile & saved address" />

      <PageBody className="space-y-5">
        {/* Profile Hero Card (BayFi-inspired clean avatar + identity card) */}
        <section className="rounded-3xl border border-border bg-card p-6 text-center shadow-card">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-charcoal font-display text-xl font-bold text-charcoal-foreground shadow-card">
            {initials ? initials : <UserRound className="size-7" aria-hidden="true" />}
          </div>
          <h2 className="mt-3.5 font-display text-2xl font-semibold text-foreground">
            {savedAddress?.name?.trim() || (session ? "Welcome back" : "Guest diner")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {session
              ? session.user.email
              : "Ordering works without an account. Sign in anytime to sync across phones."}
          </p>

          {!loading ? (
            <div className="mt-4 flex justify-center">
              {session ? (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-background px-5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  Sign out
                </button>
              ) : (
                <Link
                  to="/auth"
                  search={{ from: "account" }}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-charcoal px-6 text-xs font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
                >
                  Sign in or create account
                </Link>
              )}
            </div>
          ) : null}
        </section>

        {/* Quick Links list card */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <ul className="divide-y divide-border/70">
            <li>
              <Link
                to="/orders"
                className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
              >
                <span className="flex items-center gap-3.5">
                  <span className="flex size-10 items-center justify-center rounded-full bg-tint-oat text-foreground">
                    <ClipboardList className="size-4.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">Your orders</span>
                    <span className="block text-xs text-muted-foreground">
                      Track live deliveries and past orders
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                to="/"
                className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
              >
                <span className="flex items-center gap-3.5">
                  <span className="flex size-10 items-center justify-center rounded-full bg-tint-peach text-primary">
                    <UtensilsCrossed className="size-4.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">
                      Today's menu
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Browse freshly prepared meals
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>

        {/* Saved Delivery Address form */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <div className="flex items-center gap-2.5 border-b border-border/70 bg-tint-oat/35 px-5 py-3.5">
            <MapPin className="size-4 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-sans text-sm font-bold text-foreground">
                Saved delivery address
              </h2>
            </div>
          </div>

          <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4 p-5">
            <p className="text-xs leading-relaxed text-muted-foreground">
              We'll automatically fill these details at checkout so ordering is faster next time.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Row id="name" label="Full name" error={errors.name}>
                <input
                  id="name"
                  autoComplete="name"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  className={inputClass}
                />
              </Row>
              <Row id="phone" label="Phone number" error={errors.phone}>
                <input
                  id="phone"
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
              </Row>
            </div>

            <Row id="zone" label="Delivery zone" error={errors.zoneId}>
              <ZoneSelect
                zones={zones}
                value={zone?.id ?? null}
                onChange={setZoneId}
                baseFee={business.base_delivery_fee}
                invalid={Boolean(errors.zoneId)}
              />
            </Row>

            <Row id="address" label="Street address" error={errors.address}>
              <input
                id="address"
                autoComplete="street-address"
                maxLength={300}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-invalid={Boolean(errors.address)}
                className={inputClass}
              />
            </Row>

            <Row id="landmark" label="Landmark" error={errors.landmark}>
              <input
                id="landmark"
                maxLength={200}
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                aria-invalid={Boolean(errors.landmark)}
                className={inputClass}
              />
            </Row>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
                {session ? "Synced to your account" : "Stored privately on this phone"}
              </p>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-card transition-colors hover:bg-primary/90 disabled:opacity-60 sm:w-auto"
              >
                {busy ? "Saving…" : "Save address"}
              </button>
            </div>
          </form>
        </section>
      </PageBody>

      <MobileBottomNav active="account" cartCount={cartCount} />
    </div>
  );
}

function Row({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-foreground/80">
        {label}
      </label>
      {children}
      {error ? (
        <p
          role="alert"
          className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
