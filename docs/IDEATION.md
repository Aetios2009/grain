# Ideation Log

*Last updated: Prompt 2 — Sand Clock Pivot, Default-Locked Flow & Time System*

## 1. Locked-In Decisions (From Prompts 1 & 2)

### Visualization & Metaphor
- **Sand Clock (Hourglass) UI:** Replaces the single abstract orb across the whole app.
  - **Top bulb:** Remaining sand/time.
  - **Active stream:** Small sand grains fall while a session is running.
  - **Bottom bulb:** When a session ends, its falling grains coalesce into **one circular orb/grain** sized proportionally to that session's length.
  - **Inspectable grains:** Tapping any bottom orb reveals how long that session lasted (local-only details).
  - **Personal vs. Group view:** Easy one-tap toggle between Personal Sand Clock and Group Sand Clock (larger hourglass, color-coded orbs per friend bouncing/clustering together).
  - **Future Feature Backlog (post-V1):** Gyroscope/accelerometer physics so tilting the phone tilts the sand inside the clock.

### Friction, Locking & Interventions
- **Always Locked by Default:** Apps/sites never open freely—even with remaining time. You must **hold a button** (high deliberate effort) to unlock and start spending time.
- **Hard Block Screens + Tone Presets:** Two core built-in tones (**Roast** and **Supportive**, ~3 distinct screens each), **plus** friend-planted custom messages (tapped onto your pool by group members, revealed only when blocked) and **personal notes to self**.
- **5-Minute Daily Safety Floor (Grayscale / Boring Mode):**
  - Available once per day at any time (or automatically as the only option when personal/group limits hit zero).
  - Completely untracked/undocumented (doesn't subtract from personal or group budgets).
  - Forced into **boring grayscale mode** so it's strictly utilitarian and not fun to exploit.
- **Contextual Approval Requests (Instead of Limit Extensions):**
  - If your Personal or Group budget is `0`, **nobody can unlock more time for you** ("too bad").
  - Requests exist for **protected windows/rules** (e.g., Bedtime `10 PM – 7 AM`, editable in settings) when you still have budget left.

### Group Governance (Admin-Free)
- **No admins:** Nobody owns or unilaterally softens the rules.
- **Asymmetric voting:**
  - Making rules **looser** (more time, removing apps, leaving) requires **majority approval**.
  - Making rules **harder** (cutting time, stricter schedules) requires **no approval**—any member can tighten the screws immediately.
- **Ratchet / Shrink Mechanic:** Unused weekly efficiency can tighten next week's allowance by a configurable **0%–25%** step-down (instead of rolling over unused time).

### Platforms & Privacy
- **Mobile:** iOS & Android (strict native enforcement, Snitch-level).
- **Desktop:** Simple **Chromium + Safari browser extension** (unpacked/developer install fine initially; applies to Incognito if enabled; **no** macOS menu-bar daemon).
- **Double-counting accepted for simplicity:** Concurrent phone + browser use is allowed to double-count rather than adding fragile active-focus arbitration.
- **Privacy First:** Zero URL/app-name surveillance sent to the server. Local-first storage for personal activity details; only timers, anonymized session orb sizes, group votes, and friend-planted notes sync.

---

## 2. Open Questions for Round 2
1. **Final Name Choice:** `Leash` vs. new sand-clock / hourglass name candidates (needed before renaming folder & GitHub repo).
2. **Time Budget Math Simplification:** Resolving edge cases between Personal Daily vs. Group Rolling-7-Day vs. Weekly 0–25% Shrink Ratchet (and free-rider protection).
3. **Hold-to-Unlock Session Flow:** Fixed-duration unlock passes (e.g., 5/10/15m) vs. open timer until app close, especially on iOS/Browser.
4. **Browser Extension Mechanics:** Full block page + hold-to-unlock inside extension vs. grayscale overlay during 5-min floor.
5. **Sync Mechanism:** Session-start/end ledger vs. 1-minute tick deltas (and preventing offline/retry drift).
6. **Minimum Viable Architecture:** Simplest backend + mobile + extension setup for personal + friend group rollout.
