# Core System Design (Ideation Draft)

*Last updated: Prompt 2*

This document captures how the core systems fit together conceptually before technical implementation begins.

---

## 1. The Sand Clock Visualization

```
       ╭───────────╮
       │  ░░░░░░░  │  <- Remaining budget (Top Bulb)
       │   ░░░░░   │
        ╲    ░    ╱
         ╲   ·   ╱    <- Active session: grains falling
         ╱   ·   ╲
        ╱  ●   ○  ╲
       │ ⬤  ○  ●  │  <- Completed sessions: each session merges
       ╰───────────╯     into 1 circular orb (size = duration)
```

- **Personal View:** Shows *your* daily sand clock. Each completed session becomes one orb at the bottom; tapping an orb shows its duration (and locally, which app/site if desired).
- **Group View:** A larger sand clock showing the group's shared weekly pool. Each member's completed sessions appear as **color-coded orbs** clustering/bouncing together at the bottom.
- **Easy Toggle:** Top-level switch (or swipe) between `Personal` and `Group` views so solo discipline remains front and center.

---

## 2. Time Budget Model (Under Refinement in Round 2)

| Layer | Timeframe | Purpose | Behavior at `0` |
|---|---|---|---|
| **Personal Cap** | Daily | Prevents bingeing all week's time in one day | Blocked for rest of day (except 5-min floor) |
| **Group Cap** | Rolling 7-Day (or Fixed Weekly) | Shared scarcity pool (< sum of personal caps, e.g., 50%) | **Everyone** in the group is blocked (except 5-min floor) |
| **Safety Floor** | 1x / day (5 mins) | Relapse prevention for urgent DMs/links | Untracked, **forced grayscale / boring mode** |
| **Protected Windows** | Custom schedules (e.g., 10 PM – 7 AM) | Sleep / Focus protection | Requires **Group Request Approval** even if budget > 0 |

### Design Tension to Resolve in Round 2:
1. **Rolling 7-Day vs. Fixed Weekly + 0–25% Shrink Rule:** A 0–25% "next week shrinks if you stayed under" rule works cleanly on a **fixed weekly cycle** (e.g., Monday reset), whereas a rolling 7-day window has no clear "next week" boundary.
2. **Free-Rider Edge Case:** With a shared group cap at 50% of total personal caps, one heavy user hitting their daily cap every day can starve quieter members unless there's an optional per-person weekly soft cap or clear visibility.

---

## 3. Default-Locked Interaction Loop

1. User opens a tracked app (mobile) or visits a tracked domain (browser).
2. **Immediate Block Screen** appears showing:
   - Remaining Personal & Group sand.
   - A message drawn from active **Tone Preset** (`Roast` or `Supportive`), **Friend-Planted Notes**, or **Personal Notes**.
3. **To Unlock (if budget > 0 and outside protected window):**
   - User must **Press & Hold** for `X` seconds (deliberate friction).
   - App/site unlocks for a session; sand grains fall while active.
   - When finished (or timer ends), grains coalesce into a session orb in the bottom bulb.
4. **If inside Protected Window (e.g., 10 PM – 7 AM):**
   - Hold-to-unlock is disabled; user can send a **Group Approval Request**.
5. **If Personal or Group Budget == 0:**
   - Requests are disabled ("too bad").
   - Only the **5-Minute Grayscale Floor** (1x/day, if unused) is available.

---

## 4. Privacy & Data Minimization Boundary

| Stays Strictly Local (Phone / Extension) | Synced to Backend (Minimal Shared State) |
|---|---|
| Exact app names (`Instagram`, `TikTok`) | Remaining / used seconds per user |
| Exact URLs & page titles | Anonymized session durations + timestamps (for orbs) |
| Local block lists & personal notes | Group settings, active votes, request status |
| Incognito / browser tab details | Friend-planted roast/supportive messages |
