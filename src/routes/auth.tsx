import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { ProviderButtons } from "@/components/provider-buttons";
import { useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { from?: "account" } =>
    search["from"] === "account" ? { from: "account" } : {},
  head: () => ({
    meta: [
      { title: "Staff sign in — ANNUAL 64" },
      { name: "description", content: "Sign in to manage ANNUAL 64 orders, the menu and delivery settings." },
      { property: "og:title", content: "Staff sign in — ANNUAL 64" },
      { property: "og:description", content: "Sign in to manage ANNUAL 64 orders, the menu and delivery settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";
const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

const inputClass =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden";

function AuthPage() {
  const { session, loading } = useAuth();
  const customer = Route.useSearch().from === "account";
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) void navigate({ to: customer ? "/account" : "/admin", replace: true });
  }, [loading, session, navigate, customer]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (mode === "forgot") {
      const parsed = credentials.shape.email.safeParse(email);
      if (!parsed.success) return setError("Enter a valid email address");
      setBusy(true);
      const { error: failed } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setBusy(false);
      if (failed) return setError("We couldn't send the email. Please try again in a moment.");
      return setNotice("If that email has an account, a link to set a new password is on its way.");
    }
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details");
    setBusy(true);
    if (mode === "sign-in") {
      const { error: failed } = await supabase.auth.signInWithPassword(parsed.data);
      setBusy(false);
      if (failed) {
        return setError(
          failed.message.toLowerCase().includes("confirm")
            ? "Please confirm your email first — open the link we sent you."
            : "Wrong email or password.",
        );
      }
      return;
    }
    const { data, error: failed } = await supabase.auth.signUp({
      ...parsed.data,
      options: { emailRedirectTo: customer ? `${window.location.origin}/account` : window.location.origin },
    });
    setBusy(false);
    if (failed) return setError("We couldn't create that account. Try signing in instead.");
    if (!data.session) setNotice("Check your email and open the link to confirm your account, then sign in here.");
  }

  async function withProvider(provider: "google" | "lovable") {
    setError(null);
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: customer ? `${window.location.origin}/account` : window.location.origin,
    });
    if (result.redirected) return;
    setBusy(false);
    if (result.error) setError("Sign-in didn't finish. Please try again.");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="text-center font-display text-3xl font-bold text-primary">ANNUAL 64</p>
        <h1 className="mt-2 text-center text-xl font-bold">
          {mode === "forgot"
            ? "Reset your password"
            : customer
              ? mode === "sign-in" ? "Sign in" : "Create your account"
              : mode === "sign-in" ? "Staff sign in" : "Create your staff account"}
        </h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          {mode === "forgot"
            ? "Enter your email and we'll send a link to set a new password."
            : customer
              ? "Keep your saved address and your orders on any phone."
              : "Only emails added by the manager can open the dashboard."}
        </p>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          {mode !== "forgot" ? (
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-xl bg-accent p-3 text-sm font-medium">
              {notice}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Send reset link"}
          </button>
        </form>

        {mode !== "forgot" ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <ProviderButtons onSelect={(p) => void withProvider(p)} disabled={busy} />
          </>
        ) : null}

        <div className="mt-6 space-y-2 text-center text-sm">
          {mode === "sign-in" ? (
            <>
              <button type="button" onClick={() => setMode("forgot")} className="font-semibold text-primary underline underline-offset-4">
                Forgot password?
              </button>
              <p>
                {customer ? "New here?" : "New staff member?"}{" "}
                <button type="button" onClick={() => setMode("sign-up")} className="font-semibold text-primary underline underline-offset-4">
                  Create an account
                </button>
              </p>
            </>
          ) : (
            <button type="button" onClick={() => setMode("sign-in")} className="font-semibold text-primary underline underline-offset-4">
              Back to sign in
            </button>
          )}
          <p>
            <Link to="/" className="text-muted-foreground underline underline-offset-4">
              Back to the menu
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
