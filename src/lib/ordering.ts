import { z } from "zod";

export const ORDER_STATUSES = [
  "received",
  "confirmed",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Received",
  confirmed: "Confirmed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The step staff normally move an order to next; null when the order is finished. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  received: "confirmed",
  confirmed: "out_for_delivery",
  out_for_delivery: "delivered",
  delivered: null,
  cancelled: null,
};

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

/** Delivery fee = the shop's base fee plus the extra for the customer's zone. */
export function deliveryFee(baseFee: number, zoneExtraFee: number): number {
  return baseFee + zoneExtraFee;
}

export function cartSubtotal(lines: ReadonlyArray<{ price: number; quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
}

export function plateCount(lines: ReadonlyArray<{ quantity: number }>): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** "08:00:00" -> minutes after midnight. */
export function timeToMinutes(time: string): number {
  const [h = "0", m = "0"] = time.split(":");
  return Number(h) * 60 + Number(m);
}

/** Minutes after midnight for `now` on the wall clock of `timeZone`. */
export function minutesInZone(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export interface OpeningHours {
  opens_at: string;
  closes_at: string;
  timezone: string;
  is_accepting_orders: boolean;
}

export type ShopState = "open" | "closed_hours" | "closed_manual";

/** Orders are only taken while the shop switch is on and the time is inside opening hours. */
export function shopStateAt(hours: OpeningHours, now: Date): ShopState {
  if (!hours.is_accepting_orders) return "closed_manual";
  const opens = timeToMinutes(hours.opens_at);
  const closes = timeToMinutes(hours.closes_at);
  const current = minutesInZone(now, hours.timezone);
  const inside =
    opens === closes
      ? true
      : opens < closes
        ? current >= opens && current < closes
        : current >= opens || current < closes;
  return inside ? "open" : "closed_hours";
}

/** "21:00:00" -> "9:00pm" */
export function formatClock(time: string): string {
  const total = timeToMinutes(time);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

/** Accepts 0705…, +234705… or 234705…; returns the local 11-digit form or null. */
export function normalizeNigerianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  const match = /^(?:\+?234|0)([789][01]\d{8})$/.exec(digits);
  return match?.[1] ? `0${match[1]}` : null;
}

/** Digits-only international number for wa.me links, or "" when the number is unusable. */
export function toWhatsAppNumber(input: string): string {
  const local = normalizeNigerianPhone(input);
  if (local) return `234${local.slice(1)}`;
  const digits = input.replace(/\D/g, "");
  return digits.length >= 8 ? digits : "";
}

export function whatsappLink(number: string, text: string): string {
  return `https://wa.me/${toWhatsAppNumber(number)}?text=${encodeURIComponent(text)}`;
}

export const checkoutSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your name")
    .max(100, "Name must be 100 characters or fewer"),
  phone: z
    .string()
    .trim()
    .refine((v) => normalizeNigerianPhone(v) !== null, "Enter a valid Nigerian phone number"),
  zoneId: z.string().uuid("Choose your delivery zone"),
  address: z
    .string()
    .trim()
    .min(5, "Enter your street address")
    .max(300, "Address must be 300 characters or fewer"),
  landmark: z
    .string()
    .trim()
    .min(2, "Add a landmark the rider can find")
    .max(200, "Landmark must be 200 characters or fewer"),
});
export type CheckoutValues = z.infer<typeof checkoutSchema>;

const savedAddressSchema = z.object({
  name: z.string().max(100),
  phone: z.string().max(20),
  zoneId: z.string().uuid().nullable(),
  address: z.string().max(300),
  landmark: z.string().max(200),
});
export type SavedAddress = z.infer<typeof savedAddressSchema>;

/** A remembered delivery address, or null when what was stored is unusable or empty. */
export function parseSavedAddress(value: unknown): SavedAddress | null {
  const parsed = savedAddressSchema.safeParse(value);
  if (!parsed.success) return null;
  const a = parsed.data;
  return a.name.trim() || a.phone.trim() || a.address.trim() ? a : null;
}

/** Turns the ordering step's error codes into words for the customer. */
export function orderErrorMessage(raw: string): string {
  if (raw.includes("SHOP_CLOSED")) return "Sorry, we're closed right now, so we can't take this order.";
  const unavailable = /DISH_UNAVAILABLE:(.*)$/.exec(raw);
  if (unavailable) {
    return `${unavailable[1]?.trim() || "A dish in your cart"} is no longer available today. Please remove it and try again.`;
  }
  if (raw.includes("INVALID_PHONE")) return "Please check your phone number.";
  if (raw.includes("INVALID_ZONE")) return "Please choose your delivery zone again.";
  if (raw.includes("INVALID_NAME")) return "Please enter your name.";
  if (raw.includes("INVALID_ADDRESS")) return "Please enter your street address.";
  if (raw.includes("INVALID_LANDMARK")) return "Please add a landmark.";
  if (raw.includes("EMPTY_CART") || raw.includes("INVALID_ITEM")) return "Your cart looks empty. Add a dish and try again.";
  return "We couldn't send your order. Please check your connection and try again.";
}
