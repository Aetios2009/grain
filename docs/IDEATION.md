# Ideation Log

*Last updated: Prompt 3 (Round 3)*

## 1. Locked-In Decisions (Prompts 1–3)

- **Name & Repo:** **Grain** (`Aetios2009/grain`).
- **UI & Navigation:** 4 bottom tabs (**Personal Clock**, **Group Clock**, **Group Chat**, **Statistics**). Browser extension mirrors the phone UI as a compact phone-sized corner view.
- **Onboarding:** "How It Works" page + unlock tutorial + single daily limit prompt (`30 min/day` min – `4 hrs/day` max; no "current hours" field, no "time saved all time" stats) + Roast/Supportive mode + unlimited blocked apps + join via invite code or create group.
- **Time System:** Personal Daily + Fixed Monday-reset Group Weekly (`50%–80%` slider × sum of daily limits × 7) + `0%–25%` weekly personal ratchet (50% floor). No anti-free-rider cap.
- **Unlock Flow:** Default-locked → **10s Hold** → **1m–20m Slider** (starts at 1m) with **side-by-side Personal & Group Sandfall preview** → **5 Preset Excuses** → silent Group Chat log. Early stop refunds unused sand. Tapping *any* orb (yours or friend's) in Group Clock reveals its duration.
- **5-Min Floor:** 1x/day, full color, untracked, hard closes at 5:00.
- **Messages:** Standard Block Screen class with center text + images on preset screens (incl. Mark Zuckerberg *"I want your data"*). Equal random draw from 3 Roast/Supportive screens, Personal Notes, and Group Text+Emoji Notes (sender chooses Signed vs. Anonymous; recipient can delete any note; max cap rejects overflow).
- **Streaks & Stats:** Personal Streak + Group Streak; Today / Last Week / Last Month / All Time per member (or Personal Stats if solo).
- **One Group Max & Chat:** No separate friends list, no 1-on-1 DMs—group chat only. Push notifications fire *only* on requests (not on normal unlocks).
- **Stack:** $0 **Supabase Free Tier** + **Google Sign-In** to link mobile & browser extensions; zero self-hosting.

---

## 2. Final Edge Cases for Round 3 Sign-Off (Pushbacks & Clarifications)

1. **Swapping Apps & Personal Setting Changes (1-Person vs. Majority):** Clarify exact approval rule for app-list swaps and personal limit increases in a group (1 person vs. majority) so it's 100% consistent.
2. **Google Sign-In & Local Data Sync:** Confirm syncing encrypted/minimal blocked-list + notes across phone & extension via Google/Supabase vs. phone-only local notes (which would mean extension wouldn't know your blocked sites or personal notes).
3. **Leaving a Dead Group:** Confirm whether an inactive-group fallback (e.g., if nobody responds for 7 days) should exist alongside majority-vote leaving.
4. **Uninstall Detection Mechanism:** Confirm the push-token/heartbeat dead-man's-switch (since iOS/Android have no native uninstall callback) and inactivity threshold (e.g., 24–48h).
5. **Exact 5 Preset Excuses & Max Notes Cap:** Approve the 5 preset excuses and proposed `25`-note cap.
