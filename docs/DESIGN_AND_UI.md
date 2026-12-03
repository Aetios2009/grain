# Design, Visuals & UI Specification

This file is the single source of truth for **Grain's visual language, Sand Clock visualization, screen layouts, onboarding flow, and reusable UI components**.

---

## 1. The Sand Clock Metaphor

Grain replaces abstract orbs with an animated **Sand Clock (Hourglass)** across every view:

- **Top Bulb (Remaining Budget):** Visually displays how much time remains in the current Personal day or Group week.
- **Neck & Falling Stream (Active Session):** While an unlock pass is active, fine grains of sand fall continuously from the top bulb into the bottom bulb.
- **Bottom Bulb (Session Orbs):** When a session finishes (or is stopped early), its fallen sand coalesces into **one circular session orb** sized proportionally to the session's duration.
  - **Personal View:** Single-color orbs representing your completed sessions today.
  - **Group View:** A **larger Sand Clock** where every member's completed sessions appear as **color-coded circular orbs** (one color per member) gently clustering/bouncing together at the bottom.
- **Tap-to-Inspect Any Orb:** Tapping *any* bottom orb—whether your own or another group member's in Group View—reveals that session's exact duration *(and locally synced app/site label for your own sessions only)*.

---

## 2. 4-Tab App Layout & Browser Extension Parity

Both the **Mobile App (iOS & Android)** and the **Browser Extension (Chromium & Safari)** render the **exact same 4-tab phone-sized interface** (`~380×640px` corner popup/overlay on desktop browsers) so users learn one layout and UI code stays unified.

### Tab 1 — Personal Clock
- Displays your **Personal Daily Sand Clock** (remaining today + today's session orbs).
- **Top Header Entry → Settings:** Access your Google-synced preferences (blocked apps/websites, daily limit `30m–4h`, Roast/Supportive tone mode, Focus Hours, and managing/deleting your saved notes).

### Tab 2 — Group Clock
- **Top Member Avatar Strip:** Displays every *other* group member's profile picture/avatar cleanly and prominently across the top of the screen *(excluding your own avatar, since Tab 1 is your clock; no separate "friends list"—you can only belong to **one group at a time**)*.
  - **Tapping a member's avatar** opens a sheet/page showing **their Personal Sand Clock** and the **Send Note** composer (text + emojis only, toggle **Signed** vs. **Anonymous**).
- **Main Canvas:** The larger **Group Weekly Sand Clock** showing shared weekly remaining sand and all members' color-coded session orbs at the bottom.
- *(Solo state: Prompts user to join a group via invite code or create a group and set its initial rules.)*

### Tab 3 — Group Chat
- The **only** messaging space in Grain (no 1-on-1 DMs).
- Streams:
  1. Normal text + emoji messages between members.
  2. **Silent unlock confession entries** (logged automatically when someone unlocks; no push alert).
  3. **Live request & vote cards** (Focus-Hour unlock requests, private app-swap approvals, personal/group setting change votes, leave requests, and objective uninstall/departure notices).

### Tab 4 — Statistics
- **In a Group:** Shows **Group Statistics** across every member for **Today**, **Last Week**, **Last Month**, and **All Time**, alongside the constant **Personal Streak** and **Group Streak** indicators. *(Since every member's totals appear here, personal stats are naturally included without a duplicate screen.)*
- **Solo (Not in a Group):** Automatically titles and scopes the view as **Personal Statistics** (Today / Last Week / Last Month / All Time + Personal Streak).
- **Deliberate Omission:** Do **not** display fabricated vanity stats like *"Total time saved all time."*

---

## 3. Onboarding Flow

Keep onboarding fast, transparent, and friction-free:

1. **Google Sign-In:** Single sign-on connecting mobile and desktop extension.
2. **"How It Works" Visual Explainer:** Simple diagram/page explaining the Personal Daily limit, the Group Weekly tank (`50%–80%`), the Monday `0%–25%` shrink ratchet, and the 5-minute daily safety floor.
3. **"How to Unlock" Walkthrough:** Quick interactive/visual preview of the `10s` hold → `1m–20m` slider → excuse flow so users know how to get time before their first block.
4. **Daily Limit Prompt:** Framed directly as **"What do you want your daily limit to be?"** (`30 min/day` min – `4 hrs/day` max). *Do not ask for "current daily hours" or validate against it.*
5. **Tone Selection:** Choose **Roast** or **Supportive** mode.
6. **Blocked Apps & Sites Picker:** Select unlimited apps/domains with zero paywalls.
7. **Group Setup:** Enter an invite code to join an existing group, create a new group (configuring `50%–80%` slider, `0%–25%` ratchet, and Focus Hours), or continue solo.
8. **Notification Permission Prompt:** Explicitly explain *"Used to receive and approve group requests"* before triggering the OS dialog.

---

## 4. Standard Block Screen Class & Unlock Flow UI

Every blocked screen uses a **single standardized Block Screen component/class** where the message text is centered in the middle and preset screens display an accompanying image/illustration above or behind it.

### Normal Unlock Flow (When Sand > 0 & Outside Focus Hours)
1. **Standard Block Screen:** Shows 1 randomly drawn item from the 12-item pool (centered text + preset artwork if applicable, e.g., Mark Zuckerberg meme), plus two actions: **Hold to Unlock** and the **5-Minute Floor** button (if unused today).
2. **10-Second Hold Gate:** User must press and hold the unlock button continuously for **10 full seconds** *before* the duration slider is revealed. (Releasing early resets the progress ring.)
3. **`1m–20m` Slider + Side-by-Side Sandfall Preview:**
   - Slider appears pre-set to **`1 minute`** (minimum) up to **`20 minutes`** (or remaining sand, whichever is lower).
   - **Personal Sand Clock** and **Group Sand Clock** appear **side-by-side**; dragging the slider up live-animates sand draining out of *both* top bulbs proportionally.
4. **Preset Excuse Picker:** User taps 1 of the 5 preset excuses to start the pass.
5. **Active Pass Controls:** Shows live countdown and a **Stop Early** button to lock immediately and refund unused minutes.

### Alternate Unlock States
- **During Focus Hours (with Sand > 0):** The 10s hold is replaced by **Request Time** (pick 1 of the 5 preset excuses *or* type custom text + emojis) → submits a live approval card to Group Chat.
- **When Personal or Group Sand = 0:** Unlocking is disabled (*no begging for extra time*); only the **5-Minute Daily Floor** button (if unused today) remains available.
