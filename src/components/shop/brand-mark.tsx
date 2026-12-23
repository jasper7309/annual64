import { cn } from "@/lib/utils";

interface BrandMarkProps {
  name?: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
}

/** Minimal geometric emblem + editorial wordmark for ANNUAL 64. */
export function BrandMark({
  name = "ANNUAL 64",
  subtitle,
  size = "md",
  className,
  showText = true,
}: BrandMarkProps) {
  const emblemSize =
    size === "sm"
      ? "size-8 rounded-lg text-[11px]"
      : size === "lg"
        ? "size-12 rounded-2xl text-sm"
        : "size-9 rounded-xl text-xs";

  const titleSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center bg-charcoal font-display font-bold tracking-tight text-charcoal-foreground shadow-card",
          emblemSize,
        )}
      >
        <span className="leading-none">
          64<span className="text-orange">.</span>
        </span>
      </span>
      {showText ? (
        <span className="min-w-0 leading-none">
          <span
            className={cn(
              "block truncate font-display font-bold tracking-tight text-foreground",
              titleSize,
            )}
          >
            {name}
          </span>
          {subtitle ? (
            <span className="mt-1 block truncate text-xs font-medium text-muted-foreground">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
