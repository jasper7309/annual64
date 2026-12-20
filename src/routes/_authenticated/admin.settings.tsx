import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { fieldClass, primaryButton, quietButton, useAdmin } from "@/components/admin/admin-context";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { adminInvitesQuery, adminZonesQuery, check, type Zone } from "@/lib/admin-queries";
import { formatNaira, toWhatsAppNumber } from "@/lib/ordering";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: SettingsPage,
});

type Work = () => PromiseLike<{ data: unknown; error: { message: string } | null }>;

function useChange(successMessage?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (work: Work) => check(await work()),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["business"] }),
        queryClient.invalidateQueries({ queryKey: ["zones"] }),
      ]);
      if (successMessage) toast.success(successMessage);
    },
    onError: () => toast.error("That change didn't save. Please try again."),
  });
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {hint ? <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const fee = z.number().int().min(0).max(1_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

function SettingsPage() {
  const { role } = useAdmin();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>
      <ShopCard />
      <DeliveryCard />
      {role === "admin" ? <StaffCard /> : null}
    </div>
  );
}

function ShopCard() {
  const { business } = useAdmin();
  const [opens, setOpens] = useState(business.opens_at.slice(0, 5));
  const [closes, setCloses] = useState(business.closes_at.slice(0, 5));
  const [message, setMessage] = useState(business.closed_message);
  const [whatsapp, setWhatsapp] = useState(business.whatsapp_number);
  const save = useChange("Saved");
  const toggle = useChange();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!time.safeParse(opens).success || !time.safeParse(closes).success) return void toast.error("Enter the opening and closing time.");
    const number = whatsapp.trim();
    if (number !== "" && !toWhatsAppNumber(number)) return void toast.error("Enter a valid WhatsApp number, or leave it empty.");
    save.mutate(() =>
      supabase
        .from("businesses")
        .update({ opens_at: opens, closes_at: closes, closed_message: message.trim().slice(0, 300), whatsapp_number: toWhatsAppNumber(number) })
        .eq("id", business.id),
    );
  }

  return (
    <Card title="Opening hours" hint="Lagos time. Customers can only order between these times, and all dishes go back to Not ready at closing time.">
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted p-3">
        <label htmlFor="accepting" className="min-w-0 cursor-pointer">
          <span className="block text-sm font-bold">{business.is_accepting_orders ? "Shop is taking orders" : "Shop is closed"}</span>
          <span className="text-xs text-muted-foreground">Turn off to stop all orders straight away, for example on a public holiday.</span>
        </label>
        <Switch
          id="accepting"
          checked={business.is_accepting_orders}
          disabled={toggle.isPending}
          onCheckedChange={(next) => toggle.mutate(() => supabase.from("businesses").update({ is_accepting_orders: next }).eq("id", business.id))}
          className="h-7 w-12 data-[state=checked]:bg-success [&>span]:size-6 [&>span]:data-[state=checked]:translate-x-5"
        />
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="opens" className="mb-1 block text-sm font-semibold">
              Opens at
            </label>
            <input id="opens" type="time" value={opens} onChange={(e) => setOpens(e.target.value)} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="closes" className="mb-1 block text-sm font-semibold">
              Closing time
            </label>
            <input id="closes" type="time" value={closes} onChange={(e) => setCloses(e.target.value)} className={fieldClass} />
          </div>
        </div>
        <div>
          <label htmlFor="closed-message" className="mb-1 block text-sm font-semibold">
            Message shown when the shop is switched off (optional)
          </label>
          <input id="closed-message" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="whatsapp" className="mb-1 block text-sm font-semibold">
            WhatsApp number
          </label>
          <input id="whatsapp" type="tel" inputMode="tel" value={whatsapp} maxLength={20} onChange={(e) => setWhatsapp(e.target.value)} className={fieldClass} />
        </div>
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save"}
        </button>
      </form>
    </Card>
  );
}

function DeliveryCard() {
  const { business } = useAdmin();
  const zones = useQuery(adminZonesQuery(business.id));
  const [base, setBase] = useState(String(business.base_delivery_fee));
  const [newName, setNewName] = useState("");
  const [newExtra, setNewExtra] = useState("0");
  const saveBase = useChange("Base fee saved");
  const change = useChange();

  function parseFee(raw: string): number | null {
    const parsed = fee.safeParse(raw.trim() === "" ? Number.NaN : Number(raw));
    return parsed.success ? parsed.data : null;
  }

  function submitBase(event: FormEvent) {
    event.preventDefault();
    const value = parseFee(base);
    if (value === null) return void toast.error("Enter the base fee in whole naira.");
    saveBase.mutate(() => supabase.from("businesses").update({ base_delivery_fee: value }).eq("id", business.id));
  }

  function addZone(event: FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    const extra = parseFee(newExtra);
    if (name.length < 1 || name.length > 80) return void toast.error("Enter the zone name.");
    if (extra === null) return void toast.error("Enter the extra fee in whole naira.");
    const sort = (zones.data ?? []).reduce((max, z) => Math.max(max, z.sort_order), 0) + 1;
    change.mutate(() => supabase.from("delivery_zones").insert({ business_id: business.id, name, extra_fee: extra, sort_order: sort }), {
      onSuccess: () => {
        setNewName("");
        setNewExtra("0");
      },
    });
  }

  return (
    <Card title="Delivery fees" hint="Each zone's delivery fee is the base fee plus that zone's extra.">
      <form onSubmit={submitBase} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="base-fee" className="mb-1 block text-sm font-semibold">
            Base delivery fee (₦)
          </label>
          <input id="base-fee" type="number" inputMode="numeric" min={0} step={50} value={base} onChange={(e) => setBase(e.target.value)} className={fieldClass} />
        </div>
        <button type="submit" disabled={saveBase.isPending} className={primaryButton}>
          Save base fee
        </button>
      </form>

      <h3 className="mt-6 mb-2 font-sans text-sm font-bold">Zones</h3>
      {zones.isPending ? (
        <p className="text-sm text-muted-foreground">Loading zones…</p>
      ) : zones.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">We couldn't load the zones.</p>
      ) : (
        <ul className="space-y-2">
          {zones.data.map((zone) => (
            <ZoneRow key={zone.id} zone={zone} baseFee={business.base_delivery_fee} />
          ))}
          {zones.data.length === 0 ? <li className="text-sm text-muted-foreground">No zones yet. Customers can't check out until you add one.</li> : null}
        </ul>
      )}

      <form onSubmit={addZone} className="mt-4 grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-end gap-2 rounded-xl bg-muted p-3">
        <div>
          <label htmlFor="zone-name" className="mb-1 block text-xs font-semibold">
            New zone
          </label>
          <input id="zone-name" value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="zone-extra" className="mb-1 block text-xs font-semibold">
            Extra (₦)
          </label>
          <input id="zone-extra" type="number" inputMode="numeric" min={0} step={50} value={newExtra} onChange={(e) => setNewExtra(e.target.value)} className={fieldClass} />
        </div>
        <button type="submit" disabled={change.isPending} className={quietButton}>
          Add
        </button>
      </form>
    </Card>
  );
}

function ZoneRow({ zone, baseFee }: { zone: Zone; baseFee: number }) {
  const [name, setName] = useState(zone.name);
  const [extra, setExtra] = useState(String(zone.extra_fee));
  const change = useChange();
  const dirty = name.trim() !== zone.name || extra !== String(zone.extra_fee);

  function save() {
    const parsed = fee.safeParse(extra.trim() === "" ? Number.NaN : Number(extra));
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 80) return void toast.error("Enter the zone name.");
    if (!parsed.success) return void toast.error("Enter the extra fee in whole naira.");
    change.mutate(() => supabase.from("delivery_zones").update({ name: trimmed, extra_fee: parsed.data }).eq("id", zone.id), {
      onSuccess: () => toast.success(`${trimmed} saved`),
    });
  }

  return (
    <li className="rounded-xl border border-border p-2">
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-center gap-2">
        <input aria-label="Zone name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={fieldClass} />
        <input aria-label={`Extra fee for ${zone.name}`} type="number" inputMode="numeric" min={0} step={50} value={extra} onChange={(e) => setExtra(e.target.value)} className={fieldClass} />
        <button
          type="button"
          disabled={change.isPending}
          onClick={() => change.mutate(() => supabase.from("delivery_zones").delete().eq("id", zone.id))}
          aria-label={`Delete ${zone.name}`}
          className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted-foreground">Customers pay {formatNaira(baseFee + zone.extra_fee)} delivery</p>
        {dirty ? (
          <button type="button" disabled={change.isPending} onClick={save} className="text-sm font-bold text-primary underline underline-offset-4">
            Save changes
          </button>
        ) : null}
      </div>
    </li>
  );
}

function StaffCard() {
  const { business } = useAdmin();
  const invites = useQuery(adminInvitesQuery(business.id));
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"staff" | "admin">("staff");
  const change = useChange();

  function add(event: FormEvent) {
    event.preventDefault();
    const parsed = z.string().trim().toLowerCase().email().max(255).safeParse(email);
    if (!parsed.success) return void toast.error("Enter a valid email address.");
    if (invites.data?.some((i) => i.email === parsed.data)) return void toast.error("That email is already on the list.");
    change.mutate(() => supabase.from("staff_invites").insert({ business_id: business.id, email: parsed.data, role }), {
      onSuccess: () => {
        setEmail("");
        toast.success("Added. They can now sign in with that email.");
      },
    });
  }

  const admins = invites.data?.filter((i) => i.role === "admin").length ?? 0;

  return (
    <Card title="Staff" hint="People on this list can open the dashboard after signing in with the same email. Managers can also change this list.">
      {invites.isPending ? (
        <p className="text-sm text-muted-foreground">Loading staff…</p>
      ) : invites.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">We couldn't load the staff list.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {invites.data.map((invite) => {
            const lastAdmin = invite.role === "admin" && admins <= 1;
            return (
              <li key={invite.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2 pl-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{invite.email}</p>
                  <p className="text-xs text-muted-foreground">{invite.role === "admin" ? "Manager" : "Staff"}</p>
                </div>
                <button
                  type="button"
                  disabled={change.isPending || lastAdmin}
                  title={lastAdmin ? "Add another manager before removing this one" : undefined}
                  onClick={() => change.mutate(() => supabase.from("staff_invites").delete().eq("id", invite.id))}
                  aria-label={`Remove ${invite.email}`}
                  className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
        <div>
          <label htmlFor="staff-email" className="mb-1 block text-xs font-semibold">
            Email
          </label>
          <input id="staff-email" type="email" value={email} maxLength={255} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="staff-role" className="mb-1 block text-xs font-semibold">
            Role
          </label>
          <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "staff")} className={fieldClass}>
            <option value="staff">Staff</option>
            <option value="admin">Manager</option>
          </select>
        </div>
        <button type="submit" disabled={change.isPending} className={quietButton}>
          Add
        </button>
      </form>
    </Card>
  );
}
