# Snitch Copy (Working Title — Name TBD)

> **Status:** Ideation Round 2 (No code implemented yet)

An open-source, privacy-minimal, cross-device screen time & accountability app inspired by [Snitch](https://getsnitch.co.uk/), built around a tactile **Sand Clock** visualization, **default-locked friction**, and **admin-free group accountability**.

## Core Pillars
- **The Sand Clock Visualization:** Watch remaining time as sand in the top bulb, falling grain-by-grain during active sessions, and coalescing into tap-to-inspect **session orbs** at the bottom (personal or color-coded by friend in group mode).
- **Default-Locked + Hold-to-Unlock:** Tracked apps and websites are *always* locked by default. Even with time left, you must deliberately hold to unlock a session—making the activation energy higher than mindless scrolling.
- **Cross-Device (Phone + Browser Extension):** iOS & Android apps paired with a Chromium & Safari browser extension (no heavy macOS native daemon) so laptop scrolling counts toward the same budget.
- **Personal Daily + Group Rolling-7-Day Cap:** Personal daily limits keep individual days in check, while a shared group rolling 7-day cap (smaller than the sum of members' personal limits) creates real incentive to stay under budget.
- **5-Minute Grayscale Safety Floor:** Once per day, you can trigger a guaranteed 5-minute untracked floor in **boring grayscale mode**—enough for urgent DMs without triggering a relapse.
- **Admin-Free Group Locks & Friend Roasts:** No group admins. Looser changes require a majority vote; anyone can make rules *harder* unilaterally. Friends can plant custom messages (Roast or Supportive) that only appear on your block screens.
- **Minimal Tracking / Privacy First:** App names, URLs, and personal session details stay local. Only timers, anonymized session orb sizes, votes, and friend messages sync.

## Documentation
- [Ideation Log](./docs/IDEATION.md)
- [Core System Design (Draft)](./docs/SYSTEM_DESIGN.md)
- [Living Product & Architecture Plan](./docs/PLAN.md)
