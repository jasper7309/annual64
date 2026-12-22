import { describe, expect, it } from "vitest";

import {
  cartSubtotal,
  checkoutSchema,
  deliveryFee,
  normalizeNigerianPhone,
  parseSavedAddress,
  shopStateAt,
  toWhatsAppNumber,
} from "@/lib/ordering";

const hours = {
  opens_at: "08:00:00",
  closes_at: "21:00:00",
  timezone: "Africa/Lagos",
  is_accepting_orders: true,
};
// Africa/Lagos is UTC+1 all year.
const lagos = (hhmm: string) => new Date(`2026-12-18T${hhmm}:00+01:00`);

describe("delivery fee", () => {
  it("adds the zone's extra fee to the base fee of 700", () => {
    expect(deliveryFee(700, 0)).toBe(700); // Onosa
    expect(deliveryFee(700, 200)).toBe(900); // Ayeteju
    expect(deliveryFee(700, 300)).toBe(1000); // Baba Adisa
    expect(deliveryFee(700, 400)).toBe(1100); // Outside Baba Adisa
  });

  it("totals plates per dish", () => {
    expect(cartSubtotal([{ price: 3500, quantity: 2 }, { price: 800, quantity: 3 }])).toBe(9400);
  });
});

describe("opening hours", () => {
  it("takes orders only between opening and closing time in Lagos", () => {
    expect(shopStateAt(hours, lagos("07:59"))).toBe("closed_hours");
    expect(shopStateAt(hours, lagos("08:00"))).toBe("open");
    expect(shopStateAt(hours, lagos("20:59"))).toBe("open");
    expect(shopStateAt(hours, lagos("21:00"))).toBe("closed_hours");
  });

  it("stays closed while the shop is switched off, even inside opening hours", () => {
    expect(shopStateAt({ ...hours, is_accepting_orders: false }, lagos("12:00"))).toBe("closed_manual");
  });
});

describe("checkout details", () => {
  it("accepts Nigerian mobile numbers in local and international form", () => {
    expect(normalizeNigerianPhone("0705 692 3276")).toBe("07056923276");
    expect(normalizeNigerianPhone("+2347056923276")).toBe("07056923276");
    expect(normalizeNigerianPhone("12345")).toBeNull();
    expect(toWhatsAppNumber("07056923276")).toBe("2347056923276");
  });

  it("requires name, phone, zone, street address and landmark", () => {
    const result = checkoutSchema.safeParse({ name: "", phone: "", zoneId: "", address: "", landmark: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = new Set(result.error.issues.map((i) => i.path[0]));
      expect(fields).toEqual(new Set(["name", "phone", "zoneId", "address", "landmark"]));
    }
  });
});

describe("saved address", () => {
  it("keeps a saved delivery address and ignores stored junk", () => {
    const home = { name: "Ada", phone: "08030000000", zoneId: null, address: "12 Palm Street", landmark: "Blue gate" };
    expect(parseSavedAddress(home)).toEqual(home);
    expect(parseSavedAddress({ name: 5 })).toBeNull();
    expect(parseSavedAddress({ name: "", phone: "", zoneId: null, address: "", landmark: "" })).toBeNull();
  });
});
