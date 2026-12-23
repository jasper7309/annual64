import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronDown,
  ClipboardList,
  Clock,
  Compass,
  Home,
  MapPin,
  MessageCircle,
  RefreshCw,
  Shield,
  ShoppingBag,
  UserRound,
} from "lucide-react";

import { BrandMark } from "@/components/shop/brand-mark";
import { formatClock, formatNaira, toWhatsAppNumber, whatsappLink, type ShopState } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export interface ShopBusiness {
  name: string;
  tagline: string;
  opens_at: string;
  closes_at: string;
  closed_message: string;
  whatsapp_number: string;
}

export type AppNavTab = "home" | "explore" | "orders" | "account";

const APP_NAV_ITEMS: ReadonlyArray<{
  id: AppNavTab;
  to: "/" | "/explore" | "/orders" | "/account";
  label: string;
  icon: typeof Home;
}> = [
  { id: "home", to: "/", label: "Home", icon: Home },
  { id: "explore", to: "/explore", label: "Explore", icon: Compass },
  { id: "orders", to: "/orders", label: "Orders", icon: ClipboardList },
  { id: "account", to: "/account", label: "Account", icon: UserRound },
];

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
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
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
          ? `Open · ${formatClock(business.closes_at)}`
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
        "flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/6 p-3.5",
        className,
      )}
    >
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
        <Clock className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-foreground">Kitchen is currently closed</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {state === "closed_manual"
            ? business.closed_message.trim() ||
              "We're not taking orders right now. Check back soon."
            : `Open daily from ${formatClock(business.opens_at)} to ${formatClock(business.closes_at)}.`}
        </p>
      </div>
    </div>
  );
}

/**
 * Primary application shell used on Home, Explore, Orders, and Account.
 * - Mobile: compact top bar + persistent bottom nav (Home, Explore, Orders, Account).
 * - Tablet/Desktop: slim app rail sidebar + spacious app workspace (NOT a marketing website!).
 */
export function AppShell({
  activeTab,
  cartCount = 0,
  cartSubtotal = 0,
  business,
  children,
}: {
  activeTab: AppNavTab;
  cartCount?: number;
  cartSubtotal?: number;
  business?: ShopBusiness | undefined;
  children: ReactNode;
}) {
  const hasWhatsApp = business ? Boolean(toWhatsAppNumber(business.whatsapp_number)) : false;

  return (
    <div className="min-h-screen bg-background md:flex">
      {/* ─── Tablet / Desktop App Rail (keeps app identity on larger screens) ─── */}
      <aside
        aria-label="App navigation"
        className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-20 md:shrink-0 md:flex-col md:border-r md:border-border/80 md:bg-sidebar lg:w-60"
      >
        <div className="flex h-16 items-center justify-center border-b border-border/70 px-3 lg:justify-start lg:px-5">
          <Link to="/" className="shrink-0">
            <span className="lg:hidden">
              <BrandMark name={business?.name ?? "ANNUAL 64"} size="sm" showText={false} />
            </span>
            <span className="hidden lg:inline-flex">
              <BrandMark
                name={business?.name ?? "ANNUAL 64"}
                subtitle="Food Delivery"
                size="sm"
              />
            </span>
          </Link>
        </div>

        <nav aria-label="Primary destinations" className="flex-1 space-y-1.5 p-2.5 lg:p-3">
          {APP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <Link
                key={item.id}
                to={item.to}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={cn(
                  "flex h-11 items-center justify-center gap-3 rounded-2xl text-sm font-medium transition-all lg:justify-start lg:px-3.5",
                  active
                    ? "bg-charcoal font-semibold text-charcoal-foreground shadow-card"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Prominent Cart + Utility controls in desktop app rail */}
        <div className="space-y-2 border-t border-border/70 p-2.5 lg:p-3.5">
          <Link
            to="/cart"
            aria-label={cartCount > 0 ? `Open cart (${cartCount} items)` : "Open cart"}
            className={cn(
              "flex h-11 items-center justify-center gap-2.5 rounded-2xl text-sm font-semibold transition-all active:scale-[0.98] lg:justify-between lg:px-3.5",
              cartCount > 0
                ? "bg-primary text-primary-foreground shadow-card hover:bg-primary/90"
                : "border border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Cart</span>
            </span>
            {cartCount > 0 ? (
              <span className="hidden items-center gap-1.5 text-xs font-bold tabular-nums lg:flex">
                <span>{cartCount}</span>
                {cartSubtotal > 0 ? <span>· {formatNaira(cartSubtotal)}</span> : null}
              </span>
            ) : null}
          </Link>

          {hasWhatsApp && business ? (
            <a
              href={whatsappLink(
                business.whatsapp_number,
                `Hello ${business.name}, I need help with an order.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp support"
              className="flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-whatsapp lg:justify-start lg:px-3"
            >
              <MessageCircle className="size-4 shrink-0 text-whatsapp" aria-hidden="true" />
              <span className="hidden lg:inline">WhatsApp support</span>
            </a>
          ) : null}

          <Link
            to="/admin"
            title="Staff console"
            className="flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:justify-start lg:px-3"
          >
            <Shield className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Staff console</span>
          </Link>
        </div>
      </aside>

      {/* ─── Active Screen Area ─────────────────────────── */}
      <div className="min-w-0 flex-1">{children}</div>

      {/* ─── Persistent Mobile Bottom Navigation ─────────── */}
      <MobileBottomNav active={activeTab} />
    </div>
  );
}

/** Compact mobile/tablet-friendly top app bar for Home. */
export function AppHeader({
  business,
  state,
  zoneLabel,
  onOpenZone,
  cartCount,
}: {
  business: ShopBusiness;
  state: ShopState | null;
  zoneLabel: string;
  onOpenZone: () => void;
  cartCount: number;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-5xl items-center justify-between gap-2.5 px-4 sm:px-6">
        {/* Tappable delivery zone selector (native food-app pattern) */}
        <button
          type="button"
          onClick={onOpenZone}
          className="flex min-w-0 cursor-pointer items-center gap-2 rounded-full py-1 pr-2 text-left transition-colors hover:bg-muted/70"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint-peach text-primary">
            <MapPin className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Deliver to
              <ChevronDown className="size-3" aria-hidden="true" />
            </span>
            <span className="block truncate text-sm font-bold text-foreground">{zoneLabel}</span>
          </span>
        </button>

        {/* Right cluster: status pill + prominent cart entry */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden sm:inline-flex">
            <StatusPill business={business} state={state} />
          </span>
          <span className="inline-flex sm:hidden">
            <StatusPill business={business} state={state} compact />
          </span>

          <Link
            to="/cart"
            aria-label={cartCount > 0 ? `Open cart (${cartCount} items)` : "Open cart"}
            className={cn(
              "relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-all active:scale-95",
              cartCount > 0
                ? "bg-charcoal text-charcoal-foreground shadow-card hover:bg-primary"
                : "border border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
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

/** Persistent floating cart action bar above mobile bottom nav. */
export function FloatingCartBar({
  plates,
  subtotal,
  closed = false,
}: {
  plates: number;
  subtotal: number;
  closed?: boolean;
}) {
  if (closed || plates <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-6 md:pl-24 lg:pl-64">
      <Link
        to="/cart"
        className="pointer-events-auto flex h-13 w-full max-w-md items-center justify-between gap-3 rounded-full bg-charcoal px-4.5 text-charcoal-foreground shadow-elevated transition-all hover:bg-primary active:scale-[0.98]"
      >
        <span className="flex items-center gap-2.5 text-sm font-semibold">
          <span className="inline-flex size-6.5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground tabular-nums">
            {plates}
          </span>
          <span>View cart</span>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
          {formatNaira(subtotal)}
          <ShoppingBag className="size-4" aria-hidden="true" />
        </span>
      </Link>
    </div>
  );
}

/** Persistent 4-tab mobile bottom navigation: Home · Explore · Orders · Account */
export function MobileBottomNav({ active }: { active: AppNavTab }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-1 rounded-full border border-border/80 bg-card/96 p-1.5 shadow-elevated backdrop-blur-md">
        {APP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <li key={item.id} className="flex-1">
              <Link
                to={item.to}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-11 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-all duration-150",
                  isActive
                    ? "bg-charcoal text-charcoal-foreground shadow-card"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Compact app header for secondary screens (Cart, Checkout, Orders, Order Tracking, Account). */
export function PageHeader({
  title,
  subtitle,
  backTo = "/",
  showOrders = false,
  showBack = true,
  right,
  wide = false,
}: {
  title: string;
  subtitle?: string | undefined;
  backTo?: "/" | "/explore" | "/cart" | "/orders" | "/account";
  showOrders?: boolean;
  showBack?: boolean;
  right?: ReactNode;
  wide?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 backdrop-blur-md">
      <div
        className={cn(
          "mx-auto flex h-15 items-center gap-2.5 px-4 sm:px-6",
          wide ? "max-w-5xl" : "max-w-3xl",
        )}
      >
        {showBack ? (
          <Link
            to={backTo}
            aria-label="Go back"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1">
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

/** Kept as thin helper for compatibility if referenced elsewhere. */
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
        "fixed right-4 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground shadow-elevated transition-all hover:border-whatsapp/40 active:scale-95",
        raised ? "bottom-36 md:bottom-6" : "bottom-20 md:bottom-6",
        className,
      )}
    >
      <MessageCircle className="size-4 text-whatsapp" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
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
        "mx-auto w-full px-4 py-5 sm:px-6",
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
        <h1 className="font-display text-2xl font-semibold text-foreground">
          We couldn't load this screen
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-charcoal px-6 text-sm font-semibold text-charcoal-foreground transition-colors hover:bg-primary"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    </div>
  );
}
