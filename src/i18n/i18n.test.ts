import { describe, expect, it } from "vitest";
import en from "./locales/en";
import { LANGUAGES, LANG_CODES } from "../../supabase/functions/_shared/languages";

const locales = import.meta.glob<{ default: Record<string, string> }>("./locales/*.ts", { eager: true });
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("UI translations", () => {
  it("has a locale file for every supported language", () => {
    for (const code of LANG_CODES) expect(Object.keys(locales)).toContain(`./locales/${code}.ts`);
    expect(LANG_CODES).toHaveLength(15);
  });

  for (const [file, mod] of Object.entries(locales)) {
    it(`${file} only uses known keys, keeps placeholders and has no empty strings`, () => {
      for (const [k, v] of Object.entries(mod.default)) {
        expect(en, `unknown key ${k}`).toHaveProperty([k]);
        expect(v.trim(), k).not.toBe("");
        expect(placeholders(v), k).toEqual(placeholders(en[k as keyof typeof en]));
      }
    });
  }

  it("fully translates the launch languages (English and Hindi)", () => {
    expect(Object.keys(locales["./locales/hi.ts"].default).sort()).toEqual(Object.keys(en).sort());
  });

  it("covers the core screens in every language", () => {
    const core = ["nav.home", "nav.check", "risk.high", "risk.low", "common.listen", "common.translate", "lang.title", "as.lost"];
    for (const code of LANG_CODES) {
      if (code === "en") continue;
      for (const k of core) expect(locales[`./locales/${code}.ts`].default, `${code} ${k}`).toHaveProperty([k]);
    }
  });

  it("marks right-to-left scripts", () => {
    expect(LANG_CODES.filter((c) => LANGUAGES[c].rtl).sort()).toEqual(["ks", "ur"]);
  });
});

describe("t()", () => {
  it("falls back to English and fills placeholders", async () => {
    const { t } = await import("./index");
    expect(t("score.toImprove", { n: 3 })).toBe("Ways to improve: 3");
    expect(t("nav.home")).toBe("Home");
  });
  it("switches language", async () => {
    const root = { lang: "", dir: "" };
    (globalThis as unknown as { document: unknown }).document = { documentElement: root };
    const i18n = await import("./index");
    await i18n.setLanguage("ta");
    expect(i18n.t("nav.home")).not.toBe("Home");
    expect(root.lang).toBe("ta");
    await i18n.setLanguage("ur");
    expect(root.dir).toBe("rtl");
    await i18n.setLanguage("en");
    expect(root.dir).toBe("ltr");
  });
});
