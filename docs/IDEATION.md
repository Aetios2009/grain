# Ideation Log

*Last updated: Prompt 3 — Named "Grain", Time Math & UX Locked, Free Hosted Stack*

## 1. Locked-In Decisions (Prompts 1–3)

### Brand & Visualization
- **App Name:** **Grain** (`Aetios2009/grain`).
- **Sand Clock UI:** Top bulb = remaining time, falling stream = active session, bottom bulb = coalesced circular **session orbs** (tap to inspect duration). Group view uses a larger hourglass with color-coded orbs per member. Tilt-to-shift sand physics stays in post-V1 backlog.

### Time-Budget System
- **Personal Daily Cap:** Set during onboarding (based on user's goal/day alongside current daily screen time). Must meet minimum/maximum sanity thresholds (TBD exact min/max in Round 3).
- **Group Weekly Cap:** Fixed **Monday** reset (non-changeable). Calculated as **`50%–80%` slider × Sum(Members' Personal Daily Caps × 7)**.
- **No anti-free-rider cap:** Deliberately omitted; social friction from one member draining the shared tank is intentional.
- **Weekly Shrink Ratchet (`0%–25%`):** Applies to Personal Daily Caps at Monday reset (indirectly tightening next week's Group Cap), floored at **50% of initial goal**. Self-lowering is free; raising requires group approval.
- **No paywalls:** Unlimited blocked apps; removing or swapping a blocked app (e.g., YouTube → Clock) requires group approval.

### Unlock Flow, Floor & Requests
- **Default-Locked + Hold-to-Unlock (`>5–10s`):** Session picker defaults to **1–2 minutes**; adding more requires manual input.
- **Side-by-Side Sandfall Preview:** Shows sand draining on *both* Personal and Group clocks as you adjust session length.
- **Early Stop Refund:** Stopping early refunds unused seconds to both clocks.
- **5-Minute Daily Safety Floor:** 1x/day, **full color (no grayscale)**, completely untracked, hard-closes at 5m.
- **Requests for Focus Hours Only:** No extra-time requests when budget = `0`. Requests apply only to Focus Hours windows (and setting/app-list loosening).

### Group Governance, Messages & Privacy
- **No separate friends system:** Groups only.
- **Asymmetric Rules:** Anyone can tighten rules unilaterally; loosening rules or swapping/removing apps requires approval.
- **3 Equal-Weight Block Message Pools:** Automatic (3 Roast *or* 3 Supportive — incl. Mark Zuckerberg *"I want your data"*), Personal Notes, and Group Member Text+Emoji Notes (delivered & stored locally, random draw).
- **Platforms & Cost:** iOS + Android + Chromium/Safari extensions (dev/unpacked OK initially, Incognito supported if enabled). Double-counting accepted. **$0 hosted free tier (Supabase)** — no self-hosting required.

---

## 2. Open Questions for Round 3 (Final Polish)
1. **Personal Goal Thresholds:** Confirm onboarding min/max daily goal thresholds (e.g., `20m–4h/day`) and whether goal must be `<=` current usage.
2. **Governance Clarification:** Confirm **1-person approval** (for Focus-Hour unlocks) vs. **Majority approval** (for loosening group settings, raising personal caps, removing/swapping blocked apps, or leaving a group).
3. **What We Missed from Snitch:** Group activity feed / "snitch" notifications when someone unlocks, weekly streaks, and group invite/leave mechanics.
4. **Block Screen Copy Approval:** Approve or edit the 3 Roast screens (incl. Zuckerberg meme) and 3 Supportive screens.
5. **Group-Written Message Moderation / Deletion:** Should you be able to delete a message a group member sent to your local pool (or only after X days), and should sender stay anonymous?
