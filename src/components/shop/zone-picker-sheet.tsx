import { Check, MapPin } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatNaira } from "@/lib/ordering";
import { cn } from "@/lib/utils";

export interface DeliveryZoneOption {
  id: string;
  name: string;
  extra_fee: number;
}

interface ZonePickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  zones: ReadonlyArray<DeliveryZoneOption>;
  baseFee: number;
  selectedId: string | null;
  onSelect: (zoneId: string) => void;
}

export function ZonePickerSheet({
  open,
  onOpenChange,
  zones,
  baseFee,
  selectedId,
  onSelect,
}: ZonePickerSheetProps) {
  const isMobile = useIsMobile();

  function handlePick(id: string) {
    onSelect(id);
    onOpenChange(false);
  }

  const listContent = (
    <div className="space-y-2 pb-4">
      {zones.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No delivery zones available yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {zones.map((zone) => {
            const active = selectedId === zone.id;
            const totalFee = baseFee + zone.extra_fee;
            return (
              <li key={zone.id}>
                <button
                  type="button"
                  onClick={() => handlePick(zone.id)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.99]",
                    active
                      ? "border-charcoal bg-tint-oat/80 shadow-card"
                      : "border-border bg-card hover:border-foreground/25 hover:bg-muted/40",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-full",
                        active
                          ? "bg-charcoal text-charcoal-foreground"
                          : "bg-tint-peach text-primary",
                      )}
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {zone.name}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {formatNaira(totalFee)} delivery fee
                      </span>
                    </span>
                  </span>
                  {active ? (
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[85vh] rounded-t-[28px] border-border bg-background px-4 pb-safe">
          <DrawerHeader className="px-1 pt-3 pb-3 text-left">
            <DrawerTitle className="font-display text-xl font-semibold text-foreground">
              Delivery area
            </DrawerTitle>
            <DrawerDescription className="text-xs text-muted-foreground">
              Choose your zone in Ibeju Lekki to see exact delivery fees.
            </DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto">{listContent}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border border-border bg-background p-6 shadow-elevated sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-semibold text-foreground">
            Delivery area
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Choose your zone in Ibeju Lekki to see exact delivery fees.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 max-h-[60vh] overflow-y-auto pr-0.5">{listContent}</div>
      </DialogContent>
    </Dialog>
  );
}
