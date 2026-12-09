// Progressive enhancement for the static landing page: liquid-glass refraction (Chromium only)
// and closing the phone menu after a link is chosen. The page works fully without it.
import { initLiquidGlass } from "../../src/lib/liquidGlass";

initLiquidGlass();

document.querySelectorAll<HTMLDetailsElement>("details[data-menu]").forEach((menu) => {
  menu.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a")) menu.open = false;
  });
  document.addEventListener("click", (e) => {
    if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary")?.focus(); }
  });
});
