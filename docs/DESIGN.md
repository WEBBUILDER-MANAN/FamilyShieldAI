---
name: "FamilyShield AI"
description: "A warm, trustworthy, fintech-inspired Android design system for FamilyShield AI, pairing crisp white and warm off-white surfaces with royal blue authority, soft teal accents, Inter typography, and tactile 3D depth."
---

## Overview

FamilyShield AI is an AI-powered family digital safety application designed for Indian smartphone users, families, and senior citizens. The design language rejects dark, alarmist "hacker" tropes in favor of a calm, authoritative, modern fintech aesthetic inspired by Apple Studios' spatial craft and leading financial trust apps.

Warm off-white and crisp white surfaces establish clarity and calm, while deep Royal Blue conveys institutional trust and protection. Soft Teal signals verified safety and AI vigilance. Generous spacing, large legible Inter typography, minimal thin-stroke icons, and subtle 3D parallax depth make complex scam, voice, and deepfake detection effortless for every generation—from tech-savvy adult children to elderly parents.

## Colors

The palette anchors on **Royal Blue** (`#1E40AF` / `#00288E`) for primary actions, trust seals, and active protection states, paired with **Soft Teal** (`#0D9488` / `#006A61`) for verified safety indicators and AI scanning accents. Surfaces use warm off-white (`#FAF9F6`) as the canvas ground with pure white (`#FFFFFF`) elevated cards.

- **Primary (Royal Blue):** Used for primary CTAs, active navigation states, shield badges, and hero protection cards.
- **Secondary (Soft Teal):** Used for verified safe states, family trust rings, and secondary interactive chips.
- **Semantic Status:** Emerald-teal (`success`), warm amber (`warning`), and crimson (`error`) are reserved strictly for risk verdicts, scam alerts, and circuit-breaker states—never decorative.

```yaml
colors:
  royal-blue: "#1E40AF"
  soft-teal: "#0D9488"
  primary-soft: "#EFEFFF"
  primary-tint: "#DDE1FF"
  secondary-soft: "#E6FAF7"
  success: "#0F766E"
  on-success: "#FFFFFF"
  success-container: "#CCFBF1"
  on-success-container: "#115E59"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#92400E"
  light:
    primary: "#00288E"
    on-primary: "#FFFFFF"
    primary-container: "#1E40AF"
    on-primary-container: "#FFFFFF"
    secondary: "#006A61"
    on-secondary: "#FFFFFF"
    secondary-container: "#CCFBF1"
    on-secondary-container: "#005049"
    tertiary: "#611E00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFEDE7"
    on-tertiary-container: "#5A1B00"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF9F6"
    on-background: "#1A1C1A"
    surface: "#FAF9F6"
    surface-dim: "#EFEEEB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F4F3F1"
    surface-container: "#EFEEEB"
    surface-container-high: "#E9E8E5"
    surface-container-highest: "#E3E2E0"
    on-surface: "#1A1C1A"
    surface-variant: "#E1E1F2"
    on-surface-variant: "#444653"
    outline: "#757684"
    outline-variant: "#C4C5D5"
    inverse-surface: "#2F312F"
    inverse-on-surface: "#F1F1EE"
    inverse-primary: "#B8C4FF"
  dark:
    primary: "#B8C4FF"
    on-primary: "#002584"
    primary-container: "#1E40AF"
    on-primary-container: "#FFFFFF"
    secondary: "#6BD8CB"
    on-secondary: "#003732"
    secondary-container: "#005049"
    on-secondary-container: "#CCFBF1"
    tertiary: "#FFB59A"
    on-tertiary: "#5A1B00"
    tertiary-container: "#872D00"
    on-tertiary-container: "#FFDBCE"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#121412"
    on-background: "#E3E2E0"
    surface: "#121412"
    surface-dim: "#121412"
    surface-bright: "#292A29"
    surface-container-lowest: "#0D0F0D"
    surface-container-low: "#1A1C1A"
    surface-container: "#1F201E"
    surface-container-high: "#292A29"
    surface-container-highest: "#343533"
    on-surface: "#E3E2E0"
    surface-variant: "#444653"
    on-surface-variant: "#C4C5D5"
    outline: "#8E909F"
    outline-variant: "#444653"
    inverse-surface: "#E3E2E0"
    inverse-on-surface: "#2F312F"
    inverse-primary: "#3755C3"
```

## Typography

FamilyShield AI uses **Inter** across all display, headline, title, body, and label roles for maximum legibility on Android screens and effortless scanning by senior citizens. **JetBrains Mono** is reserved for verification codes, timestamps, audio durations, and financial amounts requiring tabular alignment.

All icons use minimal thin-stroke glyphs (`Material Symbols Outlined` at weight 300) to maintain a crisp, Lucide-like geometric clarity.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.6px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The Android mobile layout targets a `390px` viewport with generous `20px` (`page-margin`) horizontal breathing room and a strict `4px` / `8px` spacing rhythm. Cards never feel cramped; senior-friendly touch targets maintain at least `48px` height.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 28px
  page-margin: 20px
```

## Elevation & Depth

Depth is achieved through **tonal surface layering** and **soft ambient shadows** tinted with deep navy (`rgba(0, 40, 142, 0.06)` and `rgba(15, 23, 42, 0.04)`), paired with Apple Studios-inspired **3D perspective tilt** on hero shield cards and **subtle parallax scroll** across stacked sections. Hairline borders (`outline-variant` at low opacity) are used sparingly only where cards sit on matching white surfaces.

## Shapes

All interactive surfaces use generous, friendly corner radii that soften the security domain and feel approachable for families.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Motion is tactile, fluid, and purposeful—inspired by Apple Studios spatial transitions. Hero cards respond to pointer/scroll with subtle 3D perspective (`perspective(900px)`), progress rings animate smoothly, and tactile press states scale down slightly (`scale(0.98)`). All motion honors `prefers-reduced-motion` and animates only `transform` and `opacity`.

```yaml
motion:
  press:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  card-tilt:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 380ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  parallax-scroll:
    duration: 450ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, reassuring, clear, and protective—like a knowledgeable family member explaining a risk without causing panic. Never alarmist, never jargon-heavy.
- **Capitalisation:** Sentence case for headings, buttons, and labels; Title Case for proper feature names (`ScamGuard AI`, `VoiceShield`, `Family Circuit Breaker`).
- **Terminology:** Use "Protection" instead of "Firewall", "Trusted Family" instead of "Whitelist", "Circuit Breaker" for financial approval pauses, and "Digital Arrest Scam" explicitly when educating on impersonation calls.
- **Button labels:** Action-oriented verb phrases (`Scan Message`, `Verify Audio`, `Approve Request`, `Alert Family`).
- **Numbers & dates:** Indian Rupee formatting (`₹45,000`), relative timestamps (`2 mins ago`, `Today, 10:42 AM`) with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
