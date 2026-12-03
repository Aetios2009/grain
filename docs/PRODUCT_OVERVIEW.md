# Grain — Complete Product & System Overview

*Last updated: Prompt 3*

This document is the unified blueprint for **Grain**: every core concept, how all systems fit together, the product structure, and a clear comparison against [Snitch](https://getsnitch.co.uk/).

---

## 1. Product Philosophy & Organization

Grain is built around four principles:
1. **Default-Locked, Deliberate Effort:** Scrolling should never happen on autopilot. Every tracked app/site starts locked, defaults to the smallest possible session (1–2 min), and forces a physical pause + visual consequence before opening.
2. **Psychological Scarcity Over Daily Denial:** Daily caps alone fail because *"it resets tomorrow."* Combining a **Personal Daily Goal** with a **Shared Monday-to-Sunday Group Cap (50%–80% of combined totals)** makes every minute visibly hurt both you and your group.
3. **Privacy-Minimal & Open Source:** Everything is unlocked (no Pro/Premium tiers, unlimited blocked apps). App names, exact websites, and personal notes never leave your device.
4. **Simple to Build & Free to Run:** $0 hosted backend (Supabase Free Tier), no macOS background daemon, and identical core rules across iOS, Android, Chromium, and Safari.

### Planned Repository & App Structure
```text
grain/
├── docs/                  # Product blueprint, ideation log, architecture & plan
├── apps/
│   ├── mobile/            # iOS + Android app (Sand Clock UI, native shields, groups)
│   └── extension/         # Shared WebExtension (Chromium + Safari) for domain blocking
├── packages/
│   └── shared/            # Time-budget math, ratchet calculator, message types, schemas
└── supabase/              # Free-tier Postgres schema, RLS policies, & Edge Functions
```

---

## 2. Onboarding & Time-Budget System

### A. Ultra-Simple Onboarding
1. **Self-Assessment:** *"How many hours/day do you currently spend scrolling?"* (baseline reference for stats/motivation).
2. **Set Personal Daily Goal:** User sets their target daily allowance (this becomes their **Personal Daily Cap**).
   - **Recommended Thresholds:** Minimum **`20–30 min/day`** (so the 50% shrink floor never drops below a realistic `10–15 min/day`) and maximum **`4 hrs/day`** (and must be `<=` current daily screen time, so users can't inflate group pools).
3. **Select Blocked Apps & Websites:** Unlimited apps/domains, zero paywalls.
   - *Rule:* Adding an app/site is instant. **Removing or swapping** an existing blocked app/site (e.g., swapping YouTube for Clock) **requires group approval**.
4. **Choose Tone & Write Personal Notes:** Pick **Roast** or **Supportive**, and optionally add notes to yourself.
5. **Solo or Join/Create Group:** Start solo right away, or create/join a group via a short invite code.

### B. The Dual-Clock Math (Personal Daily + Group Weekly)
- **Personal Cap (Daily, resets midnight local time):**
  - Equals your Personal Daily Goal.
  - Prevents burning a week's worth of restraint in one binge day.
- **Group Cap (Fixed Weekly, always resets Monday 00:00):**
  - Non-customizable Monday start (clean boundary for weekly shrink logic).
  - Formula:
    $$\text{Group Weekly Cap} = \text{Group Slider }(50\%\text{–}80\%) \times \sum_{i \in \text{Group}} (\text{Personal Daily Cap}_i \times 7)$$
  - **No anti-free-rider cap:** Any member can theoretically consume a disproportionate share of the group tank early in the week, leaving everyone else blocked—social friction and roasting are intentional features.
- **Personal Weekly Shrink Ratchet (0%–25%):**
  - Group configures a shrink rate (`0%–25%`).
  - Applies **only to Personal Daily Caps** at the Monday reset when you finish a week well under budget (which automatically lowers next week's Group Weekly Cap too).
  - **Hard Floor:** Can never shrink below **50% (half)** of your initial Personal Daily Goal.
  - **Asymmetry:** You can always manually **lower** your own daily goal anytime; **increasing** it requires group approval.

---

## 3. The Sand Clock & Core User Loop

### A. Visual Design
- **Personal View:** Hourglass with remaining daily sand at top, falling stream during an active pass, and coalesced circular **session orbs** at the bottom (one orb per completed session, size proportional to duration). Tap any orb to see its exact duration (and local app info).
- **Group View:** Larger hourglass showing the shared Monday-to-Sunday sand tank. Completed sessions from all members appear as **color-coded orbs** clustering gently together at the bottom. Tap a member's color/avatar to send them an anonymous/group message.
- **Easy Toggle:** One-tap switch between `Personal` and `Group`.
- **Future Backlog (Post-V1):** Accelerometer/gyroscope tilt physics so sand shifts when tilting your phone.

### B. Step-by-Step Unlock Flow (Default-Locked)
1. **Attempt to open a tracked app or website:** Immediately intercepted by Grain's block screen.
2. **Choose Session Length:** Slider/stepper starts automatically at **`1–2 minutes`** (never pre-filled to 15–30m). You must deliberately add minutes.
3. **Side-by-Side Sandfall Preview:** As you increase the session slider, **both** the Personal Sand Clock and Group Sand Clock animate side-by-side showing the exact chunk of sand that will drain from each.
4. **Hold-to-Unlock (`> 5–10 seconds`):** Press and hold the lock button until it fills. Once complete, the app/site unlocks for the chosen pass duration.
5. **Early Stop & Refund:** If you close out early and tap **End Session**, any unused whole/remaining time is **refunded** back to both your Personal and Group sand clocks, and the bottom orb shrinks to match actual time used.

### C. The 5-Minute Daily Safety Floor
- Available **1x per day**, at any time (or as the *only* remaining option if Personal or Group sand hits `0`).
- **Full color** (no grayscale filter).
- **Completely untracked/unlogged** (neither Personal nor Group clocks deduct it).
- Hard-locks immediately when the 5 minutes expire.

### D. Focus Hours & Approval Requests
- **No time-extension begging:** If Personal or Group sand is `0`, nobody can unlock extra time for you.
- **Focus Hours Only:** Users can configure protected **Focus Hours** (e.g., sleep or study/work blocks). Trying to unlock during Focus Hours—even with sand remaining—requires a **Group Approval Request**.

---

## 4. Group Governance & Messaging

### A. Admin-Free Governance
- **Nobody is admin.**
- **Making rules harder:** Any member can tighten group rules (e.g., lower the group percentage slider, increase shrink ratchet, add Focus Hours) **immediately without approval**.
- **Making rules looser / swapping apps:** Changing blocked apps (removing/swapping), raising personal caps, or relaxing group sliders requires **group approval** (majority vote for structural rule changes; 1-person approval for quick Focus-Hour unlock passes).

### B. Block-Screen Messages (3 Equal-Weight Random Sources)
Every time you hit a block screen, Grain randomly picks (equal probability, no weighting) from three pools:
1. **Automatic Mode Screens (3 Roast OR 3 Supportive, based on setting)** — includes a Roast screen featuring Mark Zuckerberg saying *"I want your data"*.
2. **Personal Notes** — Reminders you wrote to yourself.
3. **Group Member Messages** — Text + emojis only (no images). Any member in your group can tap you, type a note, and hit Enter; it delivers directly to your device and saves **locally** into your block pool. (No separate "friends list" system—groups only.)

---

## 5. Cross-Device Enforcement & Free Architecture

- **Platforms:** iOS (`FamilyControls` / `ManagedSettings`) + Android (`UsageStats` / `AccessibilityService` / Overlay) + **Chromium & Safari Web Extension** (unpacked/developer install supported; works in Incognito when user enables permission; no macOS daemon).
- **Double-Counting Accepted:** If both phone and browser have active unlocked passes simultaneously, both deduct independently—keeping sync simple and bug-free.
- **Session-Pass Sync (Instead of 1-Min Polling):** Devices register a timestamped pass (`started_at`, `planned_seconds`, `ended_at` on early stop) against **Supabase Free Tier** ($0/month, real-time sync, zero self-hosting).
- **Privacy Guarantee:** Server stores only user IDs, group membership, remaining seconds, anonymized session orb durations/timestamps, rules/votes, and transient/local-cached group notes—**never** app names or browsing URLs.

---

## 6. Grain vs. Snitch — Comparison & Gaps Check

| Feature / Area | Snitch | Grain | Status / Notes |
|---|---|---|---|
| **Core Visual** | Abstract orbs/bubbles | **Sand Clock** + tap-to-inspect session orbs | Locked in |
| **Time Scale** | Daily limits + shared pot | **Personal Daily + Fixed Weekly Group (50–80%) + 0–25% Shrink** | Locked in |
| **Relapse Protection** | Beg group for extra time | **5-min daily full-color untracked floor** (no begging at `0`) | Locked in |
| **Unlock Friction** | Hold-to-unlock + excuse | **Default 1–2m pass, >5–10s hold, live dual-clock preview, early refund** | Locked in |
| **Laptop Loophole** | Mobile only | **Chromium + Safari Extension** synced to same budget | Locked in |
| **Permissions / Tiers** | Free + Pro paywalls | **100% Free & Open Source, unlimited blocked apps** (removal locked) | Locked in |
| **Block Messages** | Friends' voice notes & roasts | **3 Auto (Roast/Supportive) + Personal + Local Group Text/Emojis** | Locked in (awaiting copy approval) |
| **Group Notifications / "Snitch" Feed** | Broadcasts excuses when you unlock | *Not yet decided* (silent vs. group feed/ping on unlock) | **Ask in Round 3** |
| **Streaks & Stats** | Group & personal streaks | *Not yet decided* (clean week / saved hours badge) | **Ask in Round 3** |
| **Invite / Leaving Rules** | Group invite links | *Not yet decided* (invite code + how leaving a group works) | **Ask in Round 3** |
