# Core Mechanics, Budget Math & State Machine

This file is the single source of truth for **Grain's time-budget formulas, bounds, Monday reset/ratchet rules, pass lifecycle, preset excuses, and streak/statistics calculations**.

---

## 1. Budget Bounds & Dual-Clock Formulas

### A. Personal Daily Cap
- **Onboarding Range:** **`30 minutes/day` minimum** to **`4 hours/day` maximum**.
- **Reset Cadence:** Daily at **00:00 local device time**.
- **Purpose:** Prevents burning an entire week of restraint in a single binge day.

### B. Group Weekly Cap
- **Reset Cadence:** Fixed **Monday 00:00** reset (non-customizable start day so weekly ratchet boundaries stay clean and aligned).
- **Formula:**
  $$\text{Group Weekly Cap} = \text{Group Slider } (50\%\text{–}80\%) \times \sum_{i \in \text{Group}} \left(\text{Personal Daily Cap}_i \times 7\right)$$
- **No Anti-Free-Rider Cap:** A single member *can* burn through the shared group tank early in the week, leaving everyone else blocked until Monday. Social friction and group accountability are intentional.

### C. Weekly Personal Shrink Ratchet (`0%–25%`)
- **Configuration:** Group selects a shrink rate from **`0%` to `25%`** (default configurable on group creation).
- **Monday Execution:** Every Monday at `00:00`, if a member finished the prior week under their personal allowance, *only* their **Personal Daily Cap** shrinks based on unused personal restraint up to the configured `0%–25%` rate (which indirectly reduces the following week's Group Weekly Cap).
- **Hard Ratchet Floor:** A user's Personal Daily Cap can never automatically shrink below **50% (half)** of their starting daily limit (and never below `15 min/day` absolute floor if starting at `30m`).
- **Manual Limit Asymmetry:**
  - **Lowering** your Personal Daily Cap takes effect **immediately** (0 approvals).
  - **Raising** your Personal Daily Cap requires **1 group member approval** (if in a group) or waits until the **next Monday reset** (if solo).

---

## 2. Unlock Pass State Machine

All tracked apps and domains are **default-locked** at all times.

```text
[Blocked App / Website Opened]
              │
              ▼
   [Standard Block Screen] ──(1x/day 5m Floor, untracked)──▶ [5m Pass] ──▶ [Hard Lock at 5:00]
              │
       ("Open Grain" → Tab 2)
              │
     ┌────────┴───────────────────────────┐
     │                                    │
(remaining_seconds == 0)     (Group Focus Hours Active & remaining_seconds > 0)
     │                                    │
     ▼                                    ▼
[Blocked: Wait for Reset]       [Request Time UI (30m / Focus-End Expiry)]
                                 (5 Excuses OR Text+Emoji)
                                          │
                                (1 Group Member Approves)
                                          │
                                          ▼
                                [Active Timestamped Pass] ◀─────────────────┐
                                                                            │
(Outside Focus Hours & remaining_seconds > 0)                               │
     │                                                                      │
     ▼                                                                      │
[Hold 10 Seconds] ─▶ [1m..20m Slider (default 1m)] ─▶ [Pick 1 of 5 Excuses]
                                                                            │
                                                   (Silent Log to Group Chat)
                                                                            │
              ┌─────────────────────────────────────────────────────────────┘
              │
              ├──(Timer reaches 0)──▶ [Re-lock + Drop Orb(planned_seconds)]
              └──(Tap "Stop Early")─▶ [Refund Unused Seconds + Re-lock + Drop Orb(actual_seconds)]
```

### Pass & Accounting Rules
- **Actual Time Units:** All internal budget, remaining-balance, and pass accounting is stored and computed in **actual seconds** (`remaining_seconds`, `planned_seconds`, `actual_seconds`)—never abstract "sand" units.
- **Focus Hours Are Group-Only:** Focus Hours exist only for users in a group; solo users never enter Focus-Hour gating.
- **Minimum / Maximum Pass:** `1 minute` (default slider start) to `20 minutes` max per unlock, capped by `min(personal_remaining_seconds, group_remaining_seconds)`.
- **Early-Stop Refund:** Ending a pass early refunds the unused seconds back into both Personal Daily and Group Weekly pools, and shrinks the resulting bottom session orb to `actual_seconds`.
- **Single Active Pass Across Devices:** A user can have **at most 1 active pass at a time** across all devices (mobile + browser extension). Attempting to start a pass on a second device while another device already has an active pass is blocked until that pass expires or is stopped early.
- **Offline Behavior (No Offline Sync):** Grain does **not** implement offline queuing or local-only unlock reconciliation for MVP. Blocked apps/websites largely require internet anyway; unlocking/syncing requires an active connection, and offline devices remain default-locked.

---

## 3. Unlock Excuses (5 Presets + Optional 120-Char Reason)

Every unlock pass (both standard unlocks and Focus-Hour requests) lets the user either pick **1 of these 5 presets** or optionally write a **custom text + emoji reason (`120` chars max)**, which is logged as the unlock reason in Group Chat:

1. **Quick DM / Reply**
2. **Work or School**
3. **Looking Something Up**
4. **Catch-up (Stories, Posts, etc.)**
5. **Just Bored (No Excuse)**

---

## 4. The 5-Minute Daily Safety Floor

- **Availability:** **1x per day**, usable at any time (or as the sole remaining option when Personal or Group sand reaches `0`).
- **Visuals:** **Full color** (no grayscale filter).
- **Accounting:** **Completely untracked and unlogged**—deducts `0` seconds from Personal or Group clocks, drops no orb, and emits no Group Chat event.
- **Cutoff:** Hard-locks immediately when `5:00` expires.

---

## 5. Streaks & Statistics Aggregation

- **Personal Streak:** Consecutive days ending with `personal_remaining >= 0` (staying within daily limit without exhausting/violating rules).
- **Group Streak:** Consecutive Monday–Sunday weeks where the group finishes with shared sand remaining (`group_remaining >= 0`) and active participation.
- **Time Windows:** Per-member totals aggregated across **Today**, **Last Week**, **Last Month**, and **All Time** (displayed in Tab 4; streaks remain constant across time-window filters).
