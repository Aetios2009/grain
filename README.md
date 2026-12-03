# Grain

> **Status:** Ideation & Product Architecture (No code implemented yet)

**Grain** is an open-source, privacy-minimal, cross-device screen time & group accountability app inspired by [Snitch](https://getsnitch.co.uk/). Built around a tactile **Sand Clock** visualization, **default-locked friction**, **personal daily caps + shared weekly group scarcity**, and **zero paywalls**.

## Core Pillars
- **The Sand Clock Visualization:** Watch remaining sand in the top bulb, falling grains during active sessions, and tap-to-inspect **session orbs** at the bottom—both in Personal View and color-coded Group View.
- **Default-Locked + Hold-to-Unlock Preview:** Distracting apps and websites are *always* locked. Unlocking requires holding for >5–10 seconds, defaults to a 1–2 minute pass, and shows a **live side-by-side preview** of sand draining from both Personal and Group clocks. Early finishes refund unused time.
- **Personal Daily + Fixed Weekly Group Cap:** Personal daily goal meets a Monday-resetting Group Weekly Cap (`50%–80%` slider of combined personal goals × 7). Includes a weekly **0%–25% personal shrink ratchet** (floored at 50% of your starting goal).
- **5-Minute Daily Safety Floor:** Once per day (in full color, untracked), you get 5 minutes for urgent checks before hard-closing.
- **Admin-Free Group Locks:** No admins, no separate friends list—just groups. Tightening rules needs no approval; loosening rules or removing a blocked app requires group approval. Focus-hour requests unlock restricted windows (never empty budgets).
- **Zero Surveillance, Zero Cost:** App names, URLs, and personal/group-written block notes stay local. Sync runs on a $0 hosted free tier (Supabase) with no self-hosting required.

## Documentation
- [Complete Product & System Overview](./docs/PRODUCT_OVERVIEW.md) — Full blueprint, system mechanics, and Snitch comparison
- [Ideation Log](./docs/IDEATION.md) — Chronological decisions and open questions
- [System Design & Data Boundaries](./docs/SYSTEM_DESIGN.md) — Technical mechanics and privacy boundaries
- [Living Project Plan](./docs/PLAN.md) — Roadmap from Ideation → Architecture → MVP
