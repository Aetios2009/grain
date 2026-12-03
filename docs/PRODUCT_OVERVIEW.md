# Grain — Complete Product & System Overview

*Last updated: Prompt 3 (Round 3)*

This document is the unified blueprint for **Grain**: app organization, exact mechanics, UI navigation, privacy boundaries, and comparison with [Snitch](https://getsnitch.co.uk/).

---

## 1. App Navigation & Extension Parity (4-Tab Structure)

Both the **Mobile App (iOS & Android)** and the **Browser Extension (Chromium & Safari)** share the exact same **4-tab phone-sized layout** (~380×640px corner popup/drawer on desktop) so users learn one interface and code stays minimal:

1. **Tab 1 — Personal Clock:**
   - Displays your **Personal Daily Sand Clock** (top remaining sand, falling stream when active, bottom coalesced session orbs—tap any orb to see session duration).
   - Top header includes **Settings** (blocked apps/sites, daily limit, Roast/Supportive mode, Focus Hours, personal notes).
2. **Tab 2 — Group Clock:**
   - Displays the larger **Group Weekly Sand Clock** with color-coded orbs per member (tapping *any* member's orb—not just your own—shows how long that session lasted).
   - Member avatars/profiles sit around/above the clock (excluding your own profile here since Tab 1 is yours; no separate "friends list"—you only belong to **one group at a time**).
   - Tapping a member's profile opens **their Personal Sand Clock** and lets you send them a text+emoji note (choose **Signed** or **Anonymous**).
3. **Tab 3 — Group Chat:**
   - The *only* messaging space (no 1-on-1 DMs).
   - Automatically logs **silent unlock confessions** (no push notification), **live Focus-Hour / setting-change requests** (which *do* trigger push notifications with clear permission wording: *"Used to receive and approve group requests"*), and normal group chat.
4. **Tab 4 — Statistics:**
   - **In a group:** Shows **Group Statistics** across every member for **Today**, **Last Week**, **Last Month**, and **All Time**, plus the constant **Group Streak** and **Personal Streak**.
   - **Not in a group (Solo):** Renders as **Personal Statistics** (Today / Last Week / Last Month / All Time + Personal Streak).
   - *Deliberately omitted:* No "total time saved all time" vanity metrics.

---

## 2. Onboarding & Time-Budget System

### A. Streamlined Onboarding
1. **How It Works Page:** Simple visual breakdown explaining the Personal Daily vs. Group Weekly math and the 5-min safety floor.
2. **How to Unlock Walkthrough:** Quick demo showing the 10s hold → slider → excuse flow.
3. **Set Daily Limit:** Framed directly as *"What do you want your daily limit to be?"*
   - **Hard Bounds:** **`30 min/day` minimum** to **`4 hrs/day` maximum** (no need to enter current hours or enforce `goal <= current`).
4. **Pick Tone Mode:** **Roast** or **Supportive**.
5. **Select Unlimited Blocked Apps / Websites** (no Pro/Premium paywalls).
6. **Join or Create a Group:** Enter an invite code, or create a group and configure its initial settings (`50%–80%` slider, `0%–25%` ratchet, Focus Hours).

### B. Dual-Clock Budget Math
- **Personal Cap (Daily, midnight reset):** Your current daily limit.
- **Group Cap (Fixed Weekly, always Monday 00:00):**
  $$\text{Group Weekly Cap} = \text{Slider }(50\%\text{–}80\%) \times \sum_{i \in \text{Group}} (\text{Personal Daily Cap}_i \times 7)$$
- **No anti-free-rider guard:** One member can burn shared sand early and force the group to roast them.
- **Weekly Shrink Ratchet (`0%–25%`):** Every Monday, unused personal restraint shrinks *only* your Personal Daily Cap (which indirectly shrinks next week's Group Weekly Cap), floored at **50% of your starting daily limit**.

---

## 3. Unlock Loop, Excuses & 5-Minute Floor

### A. Standard Unlock Flow (Default-Locked)
1. User opens a blocked app/site → **Standard Block Screen** (centered text + preset artwork/memes).
2. **Hold for 10 Seconds:** User must hold the unlock button for **10 full seconds** *before* the time slider even appears.
3. **1m–20m Slider + Dual Side-by-Side Clocks:**
   - Slider automatically starts at **`1 minute`** (up to `20 minutes` max, capped by remaining sand).
   - As the user drags the slider up, **both Personal and Group Sand Clocks animate side-by-side** showing sand draining proportionally.
4. **Pick 1 of 5 Preset Excuses** *(no custom text for standard unlocks)*:
   - e.g., *"Quick message / DM"*, *"Work or school"*, *"Looking something up"*, *"Taking a deliberate break"*, *"Just bored (be honest)"*.
5. **Unlock & Silent Chat Log:** Pass starts; Group Chat silently logs the unlock + excuse (no push alert). User can tap **Stop Early** anytime to **refund unused minutes** back into both clocks.

### B. 5-Minute Daily Safety Floor
- **1x/day**, **full color** (no grayscale), **completely untracked/unlogged**. Hard-closes at 5:00.

---

## 4. Block-Screen Messages & Note Pool

A standard reusable Block Screen component draws **randomly (equal weight)** from 3 sources:
1. **3 Preset Mode Screens** (Roast *or* Supportive — includes artwork/images, such as Mark Zuckerberg saying *"I want your data"*).
2. **Personal Notes** (self-reminders).
3. **Group-Member Notes** (text + emojis only; delivered to recipient's local storage; attributed to `— [Name]` or `— Anonymous`).
   - **Cap & Management:** Enforces a **maximum note cap** (e.g., 25 saved notes); new notes when full are politely rejected. Recipient can delete any note (own or group-sent) anytime.

---

## 5. Group Governance, Leaving & Uninstall Handling

- **Admin-Free, 1 Group Max:**
  - **Tightening rules** (lower group %, higher ratchet, adding blocked apps/focus hours): **0 approvals (instant)**.
  - **Focus-Hour unlock requests** (with 1 of 5 excuses *or* custom text+emojis; triggers push notifications): **1 group member approval**.
  - **Loosening rules / Leaving group** (raising group %, lowering ratchet, leaving group): **Majority vote**.
  - **App swaps / personal loosening (under review in Round 3):** Swapping blocked apps keeps app names **private** (group only sees *"X wants to change their blocked apps"*, prompting discussion in chat). Solo users (not in a group) wait until the **end/start of the week (Monday)** for looser personal changes.
- **Uninstall / Departure Detection:**
  - Because iOS/Android don't broadcast uninstalls directly, Grain uses push-token invalidation (`APNs`/`FCM` unregistered token) + missed daily silent check-ins to detect uninstalls, **automatically remove the user from the group, rotate the group invite code, and notify all members**.

---

## 6. Free Tech & Account Stack

- **Cost:** **$0/month**, zero self-hosting (**Supabase Free Tier**).
- **Auth & Cross-Device Sync:** **Google Sign-In** (via Supabase Auth) connects the Phone App and Chromium/Safari Extension cleanly to the same account, timers, and encrypted/synced settings.
- **Privacy Guarantee:** Server never logs app names or browsing URLs—only user IDs, group IDs, remaining/used seconds, anonymized orb durations, votes, chat messages, and transient note deliveries.
