import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { toast } from "sonner";

import { ZoneSelect } from "@/components/shop/order-summary";
import { LoadFailed, PageBody, PageHeader } from "@/components/shop/shop-shell";
import { useAuth } from "@/hooks/use-auth";
import { useSavedAddress } from "@/hooks/use-saved-address";
import { useShopData } from "@/hooks/use-shop";
import { checkoutSchema } from "@/lib/ordering";
import { loadShop } from "@/lib/shop-queries";

export const Route = createFileRoute("/account")({
  loader: ({ context }) => loadShop(context.queryClient),
  head: () => ({
    meta: [
      { title: "My address — ANNUAL 64" },
      { name: "description", content: "Save your delivery address so you don't type it every time you order." },
      { property: "og:title", content: "My address — ANNUAL 64" },
      { property: "og:description", content: "Save your delivery address so you don't type it every time you order." },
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
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden aria-invalid:border-destructive";

function AccountPage() {
  const { business, zones } = useShopData(Route.useLoaderData());
  const { session, loading, signOut } = useAuth();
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse({ name, phone, zoneId: zone?.id ?? "", address, landmark });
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
      toast.success("Address saved");
    } catch {
      toast.error("Saved on this phone, but we couldn't save it to your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background pb-10">
      <PageHeader title="My address" />
      <PageBody className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Save where you usually want your food delivered. We'll fill it in at checkout, and you can still change it
          when you're somewhere else.
        </p>

        <form onSubmit={(e) => void submit(e)} noValidate className="space-y-5">
          <Row id="name" label="Your name" error={errors.name}>
            <input id="name" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} className={inputClass} />
          </Row>
          <Row id="phone" label="Phone number" error={errors.phone}>
            <input id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 000 0000" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={Boolean(errors.phone)} className={inputClass} />
          </Row>
          <Row id="zone" label="Delivery zone" error={errors.zoneId}>
            <ZoneSelect zones={zones} value={zone?.id ?? null} onChange={setZoneId} baseFee={business.base_delivery_fee} invalid={Boolean(errors.zoneId)} />
          </Row>
          <Row id="address" label="Street address" error={errors.address}>
            <input id="address" autoComplete="street-address" maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={Boolean(errors.address)} className={inputClass} />
          </Row>
          <Row id="landmark" label="Landmark" error={errors.landmark}>
            <input id="landmark" maxLength={200} value={landmark} onChange={(e) => setLandmark(e.target.value)} aria-invalid={Boolean(errors.landmark)} className={inputClass} />
          </Row>
          <button
            type="submit"
            disabled={busy}
            className="flex h-14 w-full items-center justify-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save address"}
          </button>
        </form>

        {loading ? null : session ? (
          <section className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-semibold">Signed in as {session.user.email}</p>
            <p className="mt-1 text-muted-foreground">Your address and orders follow you on any phone.</p>
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-3 inline-flex h-10 items-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent"
            >
              Sign out
            </button>
          </section>
        ) : (
          <section className="rounded-2xl bg-accent p-4 text-sm">
            <p className="font-semibold">Use more than one phone?</p>
            <p className="mt-1 text-muted-foreground">
              Without an account, your address and orders are remembered on this phone only.
            </p>
            <Link
              to="/auth"
              search={{ from: "account" }}
              className="mt-3 inline-flex h-10 items-center rounded-full border border-orange bg-background px-4 text-sm font-semibold hover:bg-accent"
            >
              Sign in or create an account
            </Link>
          </section>
        )}
      </PageBody>
    </div>
  );
}

function Row({ id, label, error, children }: { id: string; label: string; error: string | undefined; children: React.ReactNode }) {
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
      ) : null}
    </div>
  );
}
