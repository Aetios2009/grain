# System Design & Privacy Architecture

*Last updated: Prompt 3 (Round 3)*

## 1. Unlock State Machine

```text
[Blocked App/Site]
       │
       ▼
[Standard Block Screen] ──(1x/day Floor Button)──▶ [5m Full-Color Untracked Pass] ──▶ [Hard Close]
       │
  (Hold 10s)
       │
       ▼
[1m..20m Slider + Dual Sandfall Preview]
       │
  (Pick 1 of 5 Preset Excuses)
       │
       ▼
[Active Timestamped Pass] ──▶ (Log silently to Group Chat; no push alert)
       │
       ├──(Timer hits 0)──────▶ [Lock + Drop Bottom Session Orb(planned_seconds)]
       └──(Tap "Stop Early")──▶ [Refund Unused + Drop Bottom Session Orb(actual_seconds)]
```

*During Focus Hours:* Hold-to-unlock is replaced by **Request Time** (1 of 5 excuses *or* custom text+emoji) → fires push notification to group members → **1-person approval** unlocks the pass.

---

## 2. Auth, Sync & Uninstall Detection ($0 Supabase)

- **Auth:** **Google OAuth** via Supabase Auth (shared across iOS, Android, Chromium, Safari).
- **Code Sharing:** Browser extension renders the same 4-tab phone-dimensioned React/UI view inside the extension popup/corner overlay.
- **Uninstall / Revoked-App Detection:**
  - Mobile platforms do not send an event when an app is deleted.
  - Grain maintains a lightweight daily silent check-in + push token (`APNs`/`FCM`).
  - If a push fails with `Unregistered/BadDeviceToken` OR a member misses check-ins past the threshold (e.g., 48h), the backend automatically:
    1. Removes the member from the group.
    2. Rotates the group's invite code.
    3. Sends a group alert + chat event so members know they uninstalled/dropped.

---

## 3. Privacy & Storage Matrix

| Data | Storage Location | Notes |
|---|---|---|
| Exact app bundle IDs & website domains | **Local Device** (or E2E-encrypted user blob for phone↔extension sync) | Never readable by server or group; app swaps only notify *"User requested an app list change"* |
| Received group-member notes & personal notes | **Local Device** (relayed transiently by server on send; capped at max limit) | Attributed as `Name` or `Anonymous`; deletable anytime |
| Remaining Personal & Group seconds, pass timestamps | **Supabase Free Tier** | Real-time dual-clock sync |
| Anonymized session orb durations (`user_id, color, seconds`) | **Supabase Free Tier** | Tappable by all group members to view session length |
| Group chat, requests, votes, streaks, member stats | **Supabase Free Tier** | Powers Today / Week / Month / All-Time & Streaks |
