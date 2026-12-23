import { useEffect, useState } from "react";
import { ArrowRight, Banknote, Flame } from "lucide-react";

import { BrandMark } from "@/components/shop/brand-mark";

const SPLASH_KEY = "annual64.splash.seen";
const ONBOARDING_KEY = "annual64.onboarding.v1";

/**
 * Brief native-style splash screen shown once per session.
 * Never blocks SSR and skips automatically under prefers-reduced-motion.
 */
export function AppSplash() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    try {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || window.sessionStorage.getItem(SPLASH_KEY)) return;
      window.sessionStorage.setItem(SPLASH_KEY, "1");
      setVisible(true);
      const fadeTimer = window.setTimeout(() => setLeaving(true), 520);
      const hideTimer = window.setTimeout(() => setVisible(false), 820);
      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(hideTimer);
      };
    } catch {
      return undefined;
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-background transition-opacity duration-300 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl bg-charcoal font-display text-2xl font-bold text-charcoal-foreground shadow-elevated">
          <span>
            64<span className="text-orange">.</span>
          </span>
        </div>
        <div>
          <p className="font-display text-2xl font-semibold tracking-tight text-foreground">
            ANNUAL 64
          </p>
          <p className="mt-0.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Restaurant & Bakery
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * First-visit app onboarding card (inspired by modern iOS/Android delivery apps).
 * Dismisses permanently in localStorage; returning customers jump straight to food.
 */
export function AppOnboarding({ businessName }: { businessName: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(ONBOARDING_KEY)) {
        setOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function dismiss() {
    setOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[60] flex flex-col bg-background md:items-center md:justify-center md:bg-black/45 md:p-6 md:backdrop-blur-xs"
    >
      <div className="relative flex h-full w-full flex-col bg-tint-oat md:h-auto md:max-h-[700px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:border md:border-border md:shadow-elevated">
        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <BrandMark name={businessName} size="sm" showText={false} />
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex h-9 cursor-pointer items-center rounded-full bg-card/90 px-4 text-xs font-semibold text-foreground shadow-card backdrop-blur-sm transition-colors hover:bg-card"
          >
            Skip
          </button>
        </div>

        {/* Full-bleed food visual */}
        <div className="relative flex-1 overflow-hidden bg-tint-peach md:min-h-[340px]">
          <img
            src="/hero-feast.jpg"
            alt="Freshly cooked Nigerian jollof rice, sweet plantain, grilled chicken, and meat pie"
            className="size-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-tint-oat via-tint-oat/60 to-transparent"
          />
        </div>

        {/* Bottom app copy & primary action */}
        <div className="relative z-10 px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-2 text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-card">
              <Flame className="size-3.5 text-primary" aria-hidden="true" />
              Made fresh daily
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-card">
              <Banknote className="size-3.5 text-success" aria-hidden="true" />
              Pay on delivery
            </span>
          </div>

          <h2
            id="onboarding-title"
            className="mt-5 font-display text-3xl font-semibold leading-tight tracking-tight text-foreground"
          >
            Good food, <span className="text-primary">on its way</span>
          </h2>
          <p className="mx-auto mt-2.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Order Nigerian meals and fresh bakes from {businessName} in a few taps and track your delivery right to your door.
          </p>

          <button
            type="button"
            onClick={dismiss}
            className="mt-6 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-charcoal px-6 text-sm font-semibold text-charcoal-foreground shadow-elevated transition-all hover:bg-primary active:scale-[0.98]"
          >
            Start ordering
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
