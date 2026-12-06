import { initials } from "../../lib/format";
import { cn } from "../../lib/cn";

const PALETTE = ["bg-primary-tint text-primary", "bg-secondary-container text-on-secondary-container", "bg-warning-container text-on-warning-container", "bg-tertiary-container text-tertiary"];

export function Avatar({ name, size = 44, className, ring }: { name: string; size?: number; className?: string; ring?: boolean }) {
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length;
  return (
    <span aria-hidden style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", PALETTE[idx], ring && "ring-2 ring-surface-bright", className)}>
      {initials(name)}
    </span>
  );
}
