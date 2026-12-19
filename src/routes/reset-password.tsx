import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — ANNUAL 64" },
      { name: "description", content: "Choose a new password for your ANNUAL 64 staff account." },
      { property: "og:title", content: "Set a new password — ANNUAL 64" },
      { property: "og:description", content: "Choose a new password for your ANNUAL 64 staff account." },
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
    if (failed) return setError("We couldn't save that password. Try a different one, or ask for a new link.");
    await navigate({ to: "/admin", replace: true });
  }

  const ready = !loading && session !== null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="text-center font-display text-3xl font-bold text-primary">ANNUAL 64</p>
        <h1 className="mt-2 text-center text-xl font-bold">Set a new password</h1>
        {loading ? (
          <p className="mt-6 text-center text-sm text-muted-foreground">Checking your link…</p>
        ) : !ready ? (
          <div className="mt-6 text-center text-sm">
            <p className="text-muted-foreground">
              {recovery ? "This link has expired or was already used." : "Open this page from the link in your email."}
            </p>
            <Link to="/auth" className="mt-3 inline-block font-semibold text-primary underline underline-offset-4">
              Ask for a new link
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
