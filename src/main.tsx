import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource/jetbrains-mono/500.css";
import "./styles/index.css";
import App from "./App";
import { initLiquidGlass } from "./lib/liquidGlass";
import { initI18n, useLanguage } from "./i18n";

/** Remounting on a language switch re-renders every t() call; the router keeps the current page. */
function Root() {
  const lang = useLanguage();
  return <App key={lang} />;
}

void initI18n().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});

initLiquidGlass();
