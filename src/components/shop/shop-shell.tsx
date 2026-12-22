import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList, Clock, MessageCircle } from "lucide-react";

import { formatClock, whatsappLink, toWhatsAppNumber, type ShopState } from "@/lib/ordering";
import { cn } from "@/lib/utils";

interface Business {
  name: string;
  tagline: string;
  opens_at: string;
  closes_at: string;
  closed_message: string;
  whatsapp_number: string;
}

export function StatusPill({ business, state }: { business: Business; state: ShopState | null }) {
  if (state === null) return null;
  const open = state === "open";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        open ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground",
      )}
    >
      <Clock className="size-3.5" aria-hidden="true" />
      {open
        ? `Open until ${formatClock(business.closes_at)}`
        : state === "closed_manual"
          ? "Closed today"
          : `Closed · opens ${formatClock(business.opens_at)}`}
    </span>
  );
}

export function ClosedNotice({ business, state }: { business: Business; state: ShopState | null }) {
  if (state === null || state === "open") return null;
  return (
    <div role="status" className="rounded-2xl border-2 border-primary/30 bg-primary/8 p-4 text-foreground">
      <p className="font-display text-lg font-bold text-primary">We're closed right now</p>
      <p className="mt-1 text-sm">
        {state === "closed_manual"
          ? business.closed_message.trim() || "The kitchen is not taking orders at the moment. Please check back soon."
          : `Ordering is open every day from ${formatClock(business.opens_at)} to ${formatClock(business.closes_at)}. Please come back then.`}
      </p>
    </div>
  );
}

/** Floating secondary option; the main way to order stays the Order button. */
export function WhatsAppButton({ business, raised = false }: { business: Business; raised?: boolean }) {
  if (!toWhatsAppNumber(business.whatsapp_number)) return null;
  return (
    <a
      href={whatsappLink(business.whatsapp_number, `Hello ${business.name}, I'd like to place an order.`)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "fixed right-4 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-whatsapp/40 bg-card px-4 text-sm font-semibold text-foreground shadow-warm transition-all hover:bg-accent",
        raised ? "bottom-24" : "bottom-5",
      )}
    >
      <MessageCircle className="size-5 text-whatsapp" aria-hidden="true" />
      Order on WhatsApp
    </a>
  );
}

export function PageHeader({
  title,
  backTo = "/",
  showOrders = true,
}: {
  title: string;
  backTo?: "/" | "/cart" | "/orders";
  showOrders?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background text-foreground">
      <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-3">
        <Link
          to={backTo}
          aria-label="Go back"
          className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-accent"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
        {showOrders ? (
          <Link
            to="/orders"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-semibold transition-colors hover:bg-accent"
          >
            <ClipboardList className="size-4 text-orange" aria-hidden="true" />
            My Orders
          </Link>
        ) : null}
      </div>
    </header>
  );
}

export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full max-w-2xl px-4 py-5", className)}>{children}</main>;
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <h1 className="text-xl font-bold">We couldn't load this page</h1>
        <p className="mt-2 text-sm text-muted-foreground">Please check your connection and try again.</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
