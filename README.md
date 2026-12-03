# Grain

> **Status:** Finalizing Ideation (Round 3 — No code implemented yet)

**Grain** is an open-source, privacy-minimal, cross-device screen time & group accountability app inspired by [Snitch](https://getsnitch.co.uk/). Built around a **Sand Clock** visualization, **default-locked friction**, **personal daily + shared Monday-to-Sunday group scarcity**, and **zero paywalls**.

## Core Architecture & Features
- **4-Tab Mobile App + Phone-Sized Browser Extension:**
  1. **Personal Clock** (your Sand Clock + top Settings access)
  2. **Group Clock** (shared Monday-resetting Sand Clock + member profiles to view their clocks & leave notes)
  3. **Group Chat** (unlock confession logs, live request cards, approval votes, group chatter)
  4. **Statistics** (Group Today / Last Week / Last Month / All Time + Personal & Group Streaks; or Personal Stats when solo)
- **Default-Locked + 10s Hold → 1–20m Slider → 5 Excuses:** Apps/sites start locked. Hold **10 seconds** to reveal the `1m–20m` slider with **live side-by-side Personal & Group Sandfall previews**, pick 1 of 5 preset excuses, and unlock (or stop early to refund unused sand).
- **Personal Daily (`30m–4h`) + Group Weekly (`50%–80%`) + `0%–25%` Ratchet:** Monday-to-Sunday group cap with weekly personal shrinking (50% floor), plus a 1x/day untracked **5-minute full-color safety floor**.
- **$0 Free Hosted Stack:** Google Sign-In via **Supabase Free Tier** (no self-hosting) linking iOS, Android, and Chromium/Safari extensions.

## Documentation
- [Complete Product & System Overview](./docs/PRODUCT_OVERVIEW.md) — Full blueprint, UI structure, and Snitch comparison
- [System Design & Data Boundaries](./docs/SYSTEM_DESIGN.md) — Pass lifecycle, budget math, privacy & sync rules
- [Ideation Log](./docs/IDEATION.md) — All locked decisions and final edge cases
- [Living Project Plan](./docs/PLAN.md) — Roadmap from Ideation → Architecture → MVP
