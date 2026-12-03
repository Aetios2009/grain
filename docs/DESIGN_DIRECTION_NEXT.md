# Next Design Direction — Warm Tactile Pop (Opal × Arc × Duolingo)

> **Status:** Queued for **after** the core technical build is 100% working on `master` (bland/wireframe UI phase).  
> **Frozen Prior Direction:** `archive/pop-zine-v1` (Pop-Zine Neo-Brutalism).

---

## 1. Core Aesthetic & References
- **Inspirations:** **Opal** (hero focus object + clean hierarchy), **Arc Browser** (bright, warm, expressive, crisp contrast), and **Duolingo** (friendly tactile 3D button press-lip without heavy black boxes).
- **Brightness:** **Brighter, closer to Arc Browser** rather than dark/moody—warm off-white canvas (`#FAF8F5`) with pure white (`#FFFFFF`) elevated cards.
- **Hero Placement:** The **Sand Clock takes Opal's centerpiece hero position**—generous breathing room around it on Tab 1 and Tab 2, never cramped.

---

## 2. Visual System Rules
- **Surfaces & Depth (No Neo-Brutalist Black Boxes):**
  - Canvas: Warm off-white (`#FAF8F5`).
  - Cards & Rows: Pure white (`#FFFFFF`) with **subtle `1px` borders** and generous **`20px` rounded corners**.
  - Tactile Controls (Buttons, Pills, Primary CTAs): **Clean `2px` bottom press-lip** (Duolingo-style subtle 3D depth that depresses `2px` on tap—no `4px` black offset shadows).
- **Typography:**
  - Display & Headers: *Plus Jakarta Sans ExtraBold* (clean, friendly, high-craft—loaded natively on Mobile via `expo-font` and Extension via `@fontsource`).
  - Timers & Readouts: *JetBrains Mono* with `tabular-nums`.
- **Color & Member Identity:**
  - Member colors & stacked sand orbs stay vibrant and distinct, framed cleanly against the bright Arc-like canvas so they read effortlessly in both Mobile and the `380×600` Extension popup.
- **Memes & Social Personality:**
  - Keeps the Gen-Z meme block screens, confession pills, and interactive polls, styled as crisp rounded cards/stickers rather than noisy bordered boxes.

---

## 3. Technical & Tooling Setup for This Pass
1. **Tailwind CSS v4** (`apps/extension`) + **NativeWind v4** (`apps/mobile`) sharing a single `4px/8px` spacing & token scale.
2. **Crafted Sand Clock Asset:** Static hourglass frame designed as a clean SVG asset; Skia / HTML5 Canvas **only** renders the dynamic sand meniscus, falling stream, and zero-overlap/zero-bounce stacked orbs clipped inside the glass mask.
3. **Headless Primitives:** Radix/shadcn-style primitives on Extension; `@gorhom/bottom-sheet` + Reanimated on Mobile; `cva` for locked component variants.
4. **Browser-First Iteration:** Refine layout, whitespace, and hierarchy in `apps/extension` (`dev:ui`) before porting to `apps/mobile`.
