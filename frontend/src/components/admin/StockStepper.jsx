import { Icon } from "@/components/site/Icon";
import { FORM_LIMITS, clampStock } from "@/lib/admin-core";
import { cn } from "@/lib/utils";

/** Pengatur stok dengan tombol besar − / +; angkanya juga bisa diketik. */
export function StockStepper({ value, onChange, label, size = "md", className, id }) {
  const big = size === "lg";
  const btn = cn(
    "grid shrink-0 place-items-center rounded-full bg-muted text-foreground transition-colors hover:bg-surface-highest disabled:opacity-40",
    big ? "size-12" : "size-9",
  );
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <button
        type="button"
        className={btn}
        aria-label={`Kurangi ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(clampStock(value - 1))}
      >
        <Icon name="remove" className={big ? "text-[24px]" : "text-[18px]"} />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={FORM_LIMITS.stockMax}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(clampStock(e.target.value))}
        onFocus={(e) => e.target.select()}
        className={cn(
          "rounded-xl border border-border bg-card text-center font-semibold tabular-nums outline-none ring-ring/40 focus:ring-2 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none",
          big ? "h-12 w-20 text-lg" : "h-9 w-14 text-sm",
          value === 0 && "text-destructive",
        )}
      />
      <button
        type="button"
        className={btn}
        aria-label={`Tambah ${label}`}
        disabled={value >= FORM_LIMITS.stockMax}
        onClick={() => onChange(clampStock(value + 1))}
      >
        <Icon name="add" className={big ? "text-[24px]" : "text-[18px]"} />
      </button>
    </div>
  );
}
