import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft } from "lucide-react";

import { BrandMark } from "@/components/shop/brand-mark";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — ANNUAL 64" },
      { name: "description", content: "Choose a new password for your ANNUAL 64 account." },
      { property: "og:title", content: "Set a new password — ANNUAL 64" },
      { property: "og:description", content: "Choose a new password for your ANNUAL 64 account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters");
    setBusy(true);
    const { error: failed } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failed) {
      return setError(
        "We couldn't save that password. Try a different one, or ask for a new link.",
      );
    }
    await navigate({ to: "/admin", replace: true });
  }

  const ready = !loading && session !== null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-card sm:p-8">
        <div className="flex justify-center">
          <BrandMark size="lg" showText={false} />
        </div>
        <h1 className="mt-4 text-center font-display text-2xl font-semibold text-foreground">
          Set a new password
        </h1>

        {loading ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">Checking your link…</p>
        ) : !ready ? (
          <div className="mt-6 text-center text-sm">
            <p className="text-muted-foreground">
              {recovery
                ? "This link has expired or was already used."
                : "Open this page from the link in your email."}
            </p>
            <Link
              to="/auth"
              className="mt-4 inline-flex h-11 items-center rounded-full bg-charcoal px-6 text-xs font-semibold text-charcoal-foreground hover:bg-primary"
            >
              Ask for a new link
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold text-foreground/80"
              >
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-3.5 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:outline-none"
              />
            </div>
            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/8 p-3 text-xs font-medium text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-card transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save password"}
            </button>
          </form>
        )}
      </div>

      <Link
        to="/"
        className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to menu
      </Link>
    </div>
  );
}
