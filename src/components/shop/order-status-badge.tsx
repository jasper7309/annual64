import { STATUS_LABEL, type OrderStatus } from "@/lib/ordering";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<OrderStatus, string> = {
  received: "bg-primary/12 text-primary border-primary/25",
  confirmed: "bg-orange/20 text-foreground border-orange/40",
  out_for_delivery: "bg-charcoal text-charcoal-foreground border-charcoal",
  delivered: "bg-success/12 text-success border-success/25",
  cancelled: "bg-muted text-muted-foreground border-border",
};

const DOT_STYLE: Record<OrderStatus, string> = {
  received: "bg-primary",
  confirmed: "bg-orange",
  out_for_delivery: "bg-orange",
  delivered: "bg-success",
  cancelled: "bg-muted-foreground/60",
};

export function OrderStatusBadge({
  status,
  className,
  showDot = true,
}: {
  status: OrderStatus;
  className?: string;
  showDot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        STATUS_STYLE[status],
        className,
      )}
    >
      {showDot ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            DOT_STYLE[status],
            status === "received" || status === "out_for_delivery" ? "animate-subtle-pulse" : "",
          )}
        />
      ) : null}
      {STATUS_LABEL[status]}
    </span>
  );
}
