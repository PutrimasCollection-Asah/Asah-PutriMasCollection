import { cn } from "@/lib/utils";
/** Material Symbols icon, matching the original screen designs. */
export function Icon({ name, filled, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn("material-symbols-outlined text-[20px]", filled && "icon-fill", className)}
    >
      {name}
    </span>
  );
}
