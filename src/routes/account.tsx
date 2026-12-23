import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Compass,
  LogOut,
  MapPin,
  MessageCircle,
  Shield,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { ZoneSelect } from "@/components/shop/order-summary";
import {
  AppShell,
  LoadFailed,
  PageBody,
  PageHeader,
} from "@/components/shop/shop-shell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSavedAddress } from "@/hooks/use-saved-address";
import { useShopData } from "@/hooks/use-shop";
import { checkoutSchema, plateCount, toWhatsAppNumber, whatsappLink } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/account")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "Account — ANNUAL 64" },
      {
        name: "description",
        content: "Manage your profile and saved delivery address for ANNUAL 64.",
      },
      { property: "og:title", content: "Account — ANNUAL 64" },
      {
        property: "og:description",
        content: "Manage your profile and saved delivery address for ANNUAL 64.",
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
  const isMobile = useIsMobile();

  const [addressOpen, setAddressOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!savedAddress) return;
    setName(savedAddress.name);
    setPhone(savedAddress.phone);
    setZoneId(savedAddress.zoneId);
    setAddress(savedAddress.address);
    setLandmark(savedAddress.landmark);
  }, [savedAddress]);

  const zone = zones.find((z) => z.id === zoneId) ?? null;
  const savedZone = savedAddress ? zones.find((z) => z.id === savedAddress.zoneId) ?? null : null;
  const cartCount = plateCount(
    Object.values(cart.items).map((quantity) => ({ quantity })),
  );
  const hasWhatsApp = Boolean(toWhatsAppNumber(business.whatsapp_number));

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
      toast.success("Delivery address saved");
      setAddressOpen(false);
    } catch {
      toast.error("Saved on this device, but we couldn't sync it to your account.");
    } finally {
      setBusy(false);
    }
  }

  const addressForm = (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
      <div className="grid gap-3.5 sm:grid-cols-2">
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

      <div className="flex items-center justify-between gap-3 pt-2">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
          {session ? "Synced to account" : "Stored on device"}
        </p>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-card transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save address"}
        </button>
      </div>
    </form>
  );

  return (
    <AppShell activeTab="account" cartCount={cartCount} business={business}>
      <div className="min-h-screen pb-28 md:pb-14">
        <PageHeader title="Account" showBack={false} wide />

        <PageBody wide className="space-y-5">
          {/* App Profile Card */}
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
                : "Sign in to sync your saved address and order history across devices."}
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

          {/* Grouped App Settings List */}
          <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
            <ul className="divide-y divide-border/70">
              <li>
                <Link
                  to="/orders"
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-oat text-foreground">
                      <ClipboardList className="size-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">Your orders</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Track live deliveries and past orders
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>

              <li>
                <button
                  type="button"
                  onClick={() => setAddressOpen(true)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-peach text-primary">
                      <MapPin className="size-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Saved delivery address
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {savedAddress
                          ? `${savedAddress.address}${savedZone ? `, ${savedZone.name}` : ""}`
                          : "Add your address for faster checkout"}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>

              <li>
                <Link
                  to="/explore"
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint-sage text-success">
                      <Compass className="size-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Explore menu
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Search dishes and browse categories
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>

              {hasWhatsApp ? (
                <li>
                  <a
                    href={whatsappLink(
                      business.whatsapp_number,
                      `Hello ${business.name}, I need help with my order.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-whatsapp/12 text-whatsapp">
                        <MessageCircle className="size-4.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground">
                          WhatsApp support
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          Message the kitchen directly
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </a>
                </li>
              ) : null}

              <li>
                <Link
                  to="/admin"
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                      <Shield className="size-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        Staff console
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Manage live orders, menu & settings
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </section>
        </PageBody>
      </div>

      {/* Bottom Sheet on mobile, Dialog on tablet/desktop */}
      {isMobile ? (
        <Drawer open={addressOpen} onOpenChange={setAddressOpen}>
          <DrawerContent className="max-h-[90vh] rounded-t-[28px] border-border bg-card px-5 pb-safe">
            <DrawerHeader className="px-0 pt-3 pb-3 text-left">
              <DrawerTitle className="font-display text-xl font-semibold text-foreground">
                Delivery address
              </DrawerTitle>
              <DrawerDescription className="text-xs text-muted-foreground">
                Saved details autofill at checkout.
              </DrawerDescription>
            </DrawerHeader>
            <div className="overflow-y-auto pb-4">{addressForm}</div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={addressOpen} onOpenChange={setAddressOpen}>
          <DialogContent className="rounded-3xl border border-border bg-card p-6 shadow-elevated sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-semibold text-foreground">
                Delivery address
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                We'll automatically fill these details at checkout next time.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-2">{addressForm}</div>
          </DialogContent>
        </Dialog>
      )}
    </AppShell>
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
        <p role="alert" className="mt-1.5 flex items-center gap-1 text-xs font-medium text-destructive">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
