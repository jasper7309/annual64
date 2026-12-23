import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Clock, MapPin, MessageSquare, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { fieldClass, primaryButton, quietButton, useAdmin } from "@/components/admin/admin-context";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { adminInvitesQuery, adminZonesQuery, check, type Zone } from "@/lib/admin-queries";
import { formatNaira, toWhatsAppNumber } from "@/lib/ordering";
import { cn } from "@/lib/utils";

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

function SettingsCard({
  icon,
  title,
  hint,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
        <span className="text-orange">{icon}</span>
        <div>
          <h2 className="text-sm font-bold">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const fee = z.number().int().min(0).max(1_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

function SettingsPage() {
  const { role } = useAdmin();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Settings</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Manage opening hours, delivery zones and staff access.
        </p>
      </div>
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
    if (!time.safeParse(opens).success || !time.safeParse(closes).success)
      return void toast.error("Enter valid opening and closing times.");
    const number = whatsapp.trim();
    if (number !== "" && !toWhatsAppNumber(number))
      return void toast.error("Enter a valid WhatsApp number, or leave it empty.");
    save.mutate(() =>
      supabase
        .from("businesses")
        .update({
          opens_at: opens,
          closes_at: closes,
          closed_message: message.trim().slice(0, 300),
          whatsapp_number: toWhatsAppNumber(number),
        })
        .eq("id", business.id),
    );
  }

  return (
    <SettingsCard
      icon={<Clock className="size-4" />}
      title="Opening hours"
      hint="Lagos time — customers can only order between these times."
    >
      {/* Accept orders toggle */}
      <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-muted p-3">
        <label htmlFor="accepting" className="min-w-0 flex-1 cursor-pointer">
          <span
            className={cn(
              "block text-sm font-bold",
              business.is_accepting_orders ? "text-success" : "text-primary",
            )}
          >
            {business.is_accepting_orders ? "Shop is taking orders" : "Shop is closed"}
          </span>
          <span className="text-xs text-muted-foreground">
            Turn off to stop all orders immediately — e.g. public holidays.
          </span>
        </label>
        <Switch
          id="accepting"
          checked={business.is_accepting_orders}
          disabled={toggle.isPending}
          onCheckedChange={(next) =>
            toggle.mutate(() =>
              supabase
                .from("businesses")
                .update({ is_accepting_orders: next })
                .eq("id", business.id),
            )
          }
          className="h-6 w-11 data-[state=checked]:bg-success [&>span]:size-5 [&>span]:data-[state=checked]:translate-x-5"
        />
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="opens" className="mb-1 block text-xs font-semibold">
              Opens at
            </label>
            <input
              id="opens"
              type="time"
              value={opens}
              onChange={(e) => setOpens(e.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor="closes" className="mb-1 block text-xs font-semibold">
              Closes at
            </label>
            <input
              id="closes"
              type="time"
              value={closes}
              onChange={(e) => setCloses(e.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
        <div>
          <label htmlFor="closed-message" className="mb-1 block text-xs font-semibold">
            Message when shop is off{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="closed-message"
            value={message}
            maxLength={300}
            placeholder="e.g. We're closed for a public holiday. See you tomorrow!"
            onChange={(e) => setMessage(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label
            htmlFor="whatsapp"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold"
          >
            <MessageSquare className="size-3.5 text-whatsapp" aria-hidden="true" />
            WhatsApp number
          </label>
          <input
            id="whatsapp"
            type="tel"
            inputMode="tel"
            value={whatsapp}
            maxLength={20}
            placeholder="0803 000 0000"
            onChange={(e) => setWhatsapp(e.target.value)}
            className={fieldClass}
          />
        </div>
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save changes"}
        </button>
      </form>
    </SettingsCard>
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
    saveBase.mutate(() =>
      supabase.from("businesses").update({ base_delivery_fee: value }).eq("id", business.id),
    );
  }

  function addZone(event: FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    const extra = parseFee(newExtra);
    if (name.length < 1 || name.length > 80) return void toast.error("Enter the zone name.");
    if (extra === null) return void toast.error("Enter the extra fee in whole naira.");
    const sort = (zones.data ?? []).reduce((max, z) => Math.max(max, z.sort_order), 0) + 1;
    change.mutate(
      () =>
        supabase.from("delivery_zones").insert({
          business_id: business.id,
          name,
          extra_fee: extra,
          sort_order: sort,
        }),
      {
        onSuccess: () => {
          setNewName("");
          setNewExtra("0");
        },
      },
    );
  }

  return (
    <SettingsCard
      icon={<MapPin className="size-4" />}
      title="Delivery fees"
      hint="Each zone's total delivery fee = base fee + zone extra."
    >
      {/* Base fee */}
      <form onSubmit={submitBase} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="base-fee" className="mb-1 block text-xs font-semibold">
            Base delivery fee (₦)
          </label>
          <input
            id="base-fee"
            type="number"
            inputMode="numeric"
            min={0}
            step={50}
            value={base}
            onChange={(e) => setBase(e.target.value)}
            className={fieldClass}
          />
        </div>
        <button type="submit" disabled={saveBase.isPending} className={primaryButton}>
          Save base fee
        </button>
      </form>

      {/* Zones */}
      <div className="mt-5">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Delivery zones
        </h3>
        {zones.isPending ? (
          <p className="text-sm text-muted-foreground">Loading zones…</p>
        ) : zones.isError ? (
          <p role="alert" className="text-sm font-semibold text-destructive">
            We couldn't load the zones.
          </p>
        ) : (
          <div className="space-y-2">
            {zones.data.map((zone) => (
              <ZoneRow key={zone.id} zone={zone} baseFee={business.base_delivery_fee} />
            ))}
            {zones.data.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground">
                No zones yet. Customers can't check out until you add one.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {/* Add zone form */}
      <form
        onSubmit={addZone}
        className="mt-4 grid grid-cols-[minmax(0,1fr)_6rem_auto] items-end gap-2 rounded-xl bg-muted p-3"
      >
        <div>
          <label htmlFor="zone-name" className="mb-1 block text-xs font-semibold">
            New zone name
          </label>
          <input
            id="zone-name"
            value={newName}
            maxLength={80}
            placeholder="e.g. Lekki Phase 1"
            onChange={(e) => setNewName(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="zone-extra" className="mb-1 block text-xs font-semibold">
            Extra (₦)
          </label>
          <input
            id="zone-extra"
            type="number"
            inputMode="numeric"
            min={0}
            step={50}
            value={newExtra}
            onChange={(e) => setNewExtra(e.target.value)}
            className={fieldClass}
          />
        </div>
        <button type="submit" disabled={change.isPending} className={cn(quietButton, "self-end")}>
          <Plus className="size-4" aria-hidden="true" />
          Add
        </button>
      </form>
    </SettingsCard>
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
    change.mutate(
      () =>
        supabase
          .from("delivery_zones")
          .update({ name: trimmed, extra_fee: parsed.data })
          .eq("id", zone.id),
      { onSuccess: () => toast.success(`${trimmed} saved`) },
    );
  }

  return (
    <div className="rounded-xl border border-border bg-background p-2">
      <div className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
        <input
          aria-label="Zone name"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          className={fieldClass}
        />
        <input
          aria-label={`Extra fee for ${zone.name}`}
          type="number"
          inputMode="numeric"
          min={0}
          step={50}
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          className={fieldClass}
        />
        <button
          type="button"
          disabled={change.isPending}
          onClick={() =>
            change.mutate(() => supabase.from("delivery_zones").delete().eq("id", zone.id))
          }
          aria-label={`Delete ${zone.name}`}
          className="flex size-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-destructive"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
        <p className="text-xs text-muted-foreground">
          Customers pay <strong>{formatNaira(baseFee + zone.extra_fee)}</strong> delivery
        </p>
        {dirty ? (
          <button
            type="button"
            disabled={change.isPending}
            onClick={save}
            className="text-xs font-bold text-primary underline underline-offset-4"
          >
            Save
          </button>
        ) : null}
      </div>
    </div>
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
    if (invites.data?.some((i) => i.email === parsed.data))
      return void toast.error("That email is already on the list.");
    change.mutate(
      () =>
        supabase.from("staff_invites").insert({
          business_id: business.id,
          email: parsed.data,
          role,
        }),
      {
        onSuccess: () => {
          setEmail("");
          toast.success("Added. They can now sign in with that email.");
        },
      },
    );
  }

  const admins = invites.data?.filter((i) => i.role === "admin").length ?? 0;

  return (
    <SettingsCard
      icon={<Users className="size-4" />}
      title="Staff"
      hint="People on this list can open the dashboard. Managers can also edit this list."
    >
      {invites.isPending ? (
        <p className="text-sm text-muted-foreground">Loading staff…</p>
      ) : invites.isError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          We couldn't load the staff list.
        </p>
      ) : (
        <ul className="mb-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
          {invites.data.map((invite) => {
            const lastAdmin = invite.role === "admin" && admins <= 1;
            return (
              <li
                key={invite.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{invite.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {invite.role === "admin" ? "Manager" : "Staff"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={change.isPending || lastAdmin}
                  title={lastAdmin ? "Add another manager before removing this one" : undefined}
                  onClick={() =>
                    change.mutate(() => supabase.from("staff_invites").delete().eq("id", invite.id))
                  }
                  aria-label={`Remove ${invite.email}`}
                  className="flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
          {invites.data.length === 0 ? (
            <li className="p-3 text-sm text-muted-foreground">No staff yet.</li>
          ) : null}
        </ul>
      )}

      <form
        onSubmit={add}
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
      >
        <div>
          <label htmlFor="staff-email" className="mb-1 block text-xs font-semibold">
            Email address
          </label>
          <input
            id="staff-email"
            type="email"
            value={email}
            maxLength={255}
            placeholder="staff@example.com"
            onChange={(e) => setEmail(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="staff-role" className="mb-1 block text-xs font-semibold">
            Role
          </label>
          <select
            id="staff-role"
            value={role}
            onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "staff")}
            className={fieldClass}
          >
            <option value="staff">Staff</option>
            <option value="admin">Manager</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={change.isPending}
          className={cn(quietButton, "sm:self-end")}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add
        </button>
      </form>
    </SettingsCard>
  );
}
