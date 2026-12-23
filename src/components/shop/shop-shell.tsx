import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ClipboardList,
  Clock,
  MapPin,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";

import { BrandMark } from "@/components/shop/brand-mark";
import { formatClock, toWhatsAppNumber, whatsappLink, type ShopState } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export interface ShopBusiness {
  name: string;
  tagline: string;
  opens_at: string;
  closes_at: string;
  closed_message: string;
  whatsapp_number: string;
}

export function StatusPill({
  business,
  state,
  compact = false,
}: {
  business: ShopBusiness;
  state: ShopState | null;
  compact?: boolean;
}) {
  if (state === null) return null;
  const open = state === "open";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        open
          ? "border-success/25 bg-success/10 text-success"
          : "border-primary/25 bg-primary/10 text-primary",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          open ? "bg-success animate-subtle-pulse" : "bg-primary",
        )}
        aria-hidden="true"
      />
      {compact
        ? open
          ? "Open"
          : "Closed"
        : open
          ? `Open until ${formatClock(business.closes_at)}`
          : state === "closed_manual"
            ? "Closed today"
            : `Opens ${formatClock(business.opens_at)}`}
    </span>
  );
}

export function ClosedNotice({
  business,
  state,
  className,
}: {
  business: ShopBusiness;
  state: ShopState | null;
  className?: string;
}) {
  if (state === null || state === "open") return null;
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/6 p-4",
        className,
      )}
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
        <Clock className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-display text-base font-semibold text-foreground">
          We're currently closed
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
          {state === "closed_manual"
            ? business.closed_message.trim() ||
              "The kitchen isn't taking orders right now. Please check back shortly."
            : `We take orders daily from ${formatClock(business.opens_at)} to ${formatClock(business.closes_at)}.`}
        </p>
      </div>
    </div>
  );
}

/** Floating WhatsApp support/order link. */
export function WhatsAppButton({
  business,
  raised = false,
  className,
}: {
  business: ShopBusiness;
  raised?: boolean;
  className?: string;
}) {
  if (!toWhatsAppNumber(business.whatsapp_number)) return null;
  return (
    <a
      href={whatsappLink(
        business.whatsapp_number,
        `Hello ${business.name}, I'd like to ask about an order.`,
      )}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${business.name} on WhatsApp`}
      className={cn(
        "fixed right-4 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-elevated transition-all hover:border-whatsapp/40 hover:bg-card active:scale-95",
        raised ? "bottom-36 md:bottom-6" : "bottom-20 md:bottom-6",
        className,
      )}
    >
      <MessageCircle className="size-4 text-whatsapp" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}

/** Primary desktop & mobile header for the customer storefront. */
export function ShopHeader({
  business,
  state,
  cartCount,
}: {
  business: ShopBusiness;
  state: ShopState | null;
  cartCount: number;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 md:gap-5">
          <Link to="/" className="min-w-0 shrink-0 rounded-xl focus-visible:outline-offset-4">
            <BrandMark name={business.name} subtitle="Restaurant & Bakery" size="md" />
          </Link>

          <span className="hidden h-6 w-px bg-border md:block" aria-hidden="true" />

          <div className="hidden min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground md:flex">
            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">Ibeju Lekki, Lagos</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <span className="hidden sm:inline-flex">
            <StatusPill business={business} state={state} />
          </span>
          <span className="inline-flex sm:hidden">
            <StatusPill business={business} state={state} compact />
          </span>

          <nav aria-label="Customer links" className="hidden items-center gap-1 md:flex">
            <Link
              to="/orders"
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ClipboardList className="size-4" aria-hidden="true" />
              Orders
            </Link>
            <Link
              to="/account"
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <UserRound className="size-4" aria-hidden="true" />
              Account
            </Link>
          </nav>

          <Link
            to="/cart"
            aria-label={cartCount > 0 ? `View cart (${cartCount} items)` : "View cart"}
            className={cn(
              "relative inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-all active:scale-95",
              cartCount > 0
                ? "bg-charcoal text-charcoal-foreground shadow-card hover:bg-primary"
                : "border border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 ? (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold leading-none text-primary-foreground tabular-nums">
                {cartCount}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Sub-page header with clean back arrow and optional quick links. */
export function PageHeader({
  title,
  subtitle,
  backTo = "/",
  showOrders = true,
  right,
  wide = false,
}: {
  title: string;
  subtitle?: string | undefined;
  backTo?: "/" | "/cart" | "/orders";
  showOrders?: boolean;
  right?: ReactNode;
  wide?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div
        className={cn(
          "mx-auto flex h-16 items-center gap-2 px-3 sm:px-6",
          wide ? "max-w-5xl" : "max-w-3xl",
        )}
      >
        <Link
          to={backTo}
          aria-label="Go back"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1 pl-1">
          <h1 className="truncate font-display text-lg font-semibold leading-tight tracking-tight text-foreground sm:text-xl">
            {title}
          </h1>
          {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {right ? (
          <div className="flex shrink-0 items-center gap-2">{right}</div>
        ) : showOrders ? (
          <Link
            to="/orders"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <ClipboardList className="size-3.5" aria-hidden="true" />
            <span>Orders</span>
          </Link>
        ) : null}
      </div>
    </header>
  );
}

/** Floating rounded mobile bottom navigation (matches BayFi / modern delivery app style). */
export function MobileBottomNav({
  active,
  cartCount = 0,
}: {
  active: "menu" | "orders" | "cart" | "account";
  cartCount?: number;
}) {
  const items = [
    { id: "menu" as const, to: "/" as const, label: "Menu", icon: UtensilsCrossed },
    { id: "orders" as const, to: "/orders" as const, label: "Orders", icon: ClipboardList },
    { id: "cart" as const, to: "/cart" as const, label: "Cart", icon: ShoppingBag },
    { id: "account" as const, to: "/account" as const, label: "Account", icon: UserRound },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-1 rounded-full border border-border/80 bg-card/95 p-1.5 shadow-elevated backdrop-blur-md">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <li key={item.id} className="flex-1">
              <Link
                to={item.to}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-11 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-all duration-150",
                  isActive
                    ? "bg-charcoal text-charcoal-foreground shadow-card"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="relative flex items-center justify-center">
                  <Icon className="size-4" aria-hidden="true" />
                  {item.id === "cart" && cartCount > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 py-px text-[9px] font-bold leading-none text-primary-foreground tabular-nums">
                      {cartCount}
                    </span>
                  ) : null}
                </span>
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Shared storefront footer. */
export function ShopFooter({ business }: { business: ShopBusiness }) {
  const hasWhatsApp = Boolean(toWhatsAppNumber(business.whatsapp_number));
  return (
    <footer className="mt-14 border-t border-border bg-card/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]">
        <div>
          <BrandMark name={business.name} subtitle="Restaurant & Bakery" size="md" />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {business.tagline ||
              "Freshly cooked Nigerian meals and bakery favourites, delivered warm across Ibeju Lekki."}
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Ibeju Lekki, Lagos · Daily {formatClock(business.opens_at)} –{" "}
            {formatClock(business.closes_at)}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Order
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/" className="text-foreground/80 transition-colors hover:text-primary">
                Today's menu
              </Link>
            </li>
            <li>
              <Link to="/cart" className="text-foreground/80 transition-colors hover:text-primary">
                Your cart
              </Link>
            </li>
            <li>
              <Link
                to="/orders"
                className="text-foreground/80 transition-colors hover:text-primary"
              >
                My orders
              </Link>
            </li>
            <li>
              <Link
                to="/account"
                className="text-foreground/80 transition-colors hover:text-primary"
              >
                Saved address & account
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Help & Staff
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {hasWhatsApp ? (
              <li>
                <a
                  href={whatsappLink(
                    business.whatsapp_number,
                    `Hello ${business.name}, I have a question.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-foreground/80 transition-colors hover:text-whatsapp"
                >
                  <MessageCircle className="size-4 text-whatsapp" aria-hidden="true" />
                  Order on WhatsApp
                </a>
              </li>
            ) : null}
            <li>
              <Link
                to="/admin"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Staff dashboard
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {business.name}. Pay on delivery.
      </div>
    </footer>
  );
}

export function PageBody({
  children,
  className,
  wide = false,
}: {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <main
      className={cn(
        "mx-auto w-full px-4 py-6 sm:px-6",
        wide ? "max-w-5xl" : "max-w-3xl",
        className,
      )}
    >
      {children}
    </main>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-muted">
          <RefreshCw className="size-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          We couldn't load this page
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Please check your internet connection and try again.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>
  );
}
