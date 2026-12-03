# Group Governance, Messaging & Copy Specification

This file is the single source of truth for **group membership rules, admin-free voting math, invite codes, chat/notification policies, the 12-item block-screen pool, and preset Roast/Supportive copy**.

---

## 1. Group Membership & Invite Codes

- **One Group Max:** A user may belong to **at most 1 group** at a time (no separate friends list, no multi-group switching, no 1-on-1 DMs outside Group Chat).
- **Admin-Free Design:** Every member has equal standing; nobody can unilaterally soften rules or kick members.
- **Focus Hours Are Group-Only:** Focus Hours exist **only** within a group. Solo users do not have Focus Hours.
- **1-Member Auto-Disband:** If a group has only **1 remaining member for 7 consecutive days**, the group is automatically deleted/disbanded.
- **Invite Code Lifecycle:**
  - Created automatically when a user starts a group and configures initial group settings (`50%–80%` cap, `0%–25%` ratchet, Focus Hours).
  - **Automatic Rotation:** The invite code automatically regenerates/rotates whenever **any member leaves** or is **automatically removed due to uninstall**.

---

## 2. Three-Tier Admin-Free Voting Split

Where **Majority** is required, it strictly equals **half + 1**:
$$\text{Majority Threshold} = \left\lfloor \frac{N}{2} \right\rfloor + 1$$
*(where $N$ is the current number of members in the group).*

| Tier | Required Approvals | Covered Actions & Rules |
|---|---|---|
| **Tier 1 — Tightening** | **0 approvals (Instant)** | Lowering the Group % slider (`50%–80%`), increasing the Weekly Shrink Ratchet (`0%–25%`), adding new Focus Hours, adding new blocked apps/sites, lowering your own Personal Daily Cap. |
| **Tier 2 — Personal Exceptions & Swaps** | **1 group member** | • **Focus-Hour unlock requests** (when sand > 0).<br>• **Swapping or removing personal blocked apps/sites:** App/site names stay **100% private**—the request card only states *"X wants to change their blocked apps"*, prompting members to ask why in Group Chat before 1 person approves.<br>• **Raising your Personal Daily Cap** *(in a group; solo users wait until Monday 00:00)*. |
| **Tier 3 — Group Loosening & Leaving** | **Majority (`⌊N/2⌋ + 1`)** | • Raising the Group % slider, lowering the Weekly Shrink Ratchet, loosening/removing Group Focus Hours.<br>• **Leaving a group:** Leaves immediately upon majority approval (no 7-day cooldown). |

### Voting Rules, Concurrency & Expiry
- **Requester Auto-Vote:** Submitting a request automatically counts as the requester's **`Yes`** vote (so $N=2$ requires $\lfloor 2/2 \rfloor + 1 = 2$ total votes: the requester + 1 other member).
- **Concurrent Votes:** Concurrent votes/requests **are allowed** in general (e.g., multiple settings changes or personal requests can be open at the same time), **except for group membership changes** (only 1 membership-changing vote may be open at a time).
- **Dynamic $N$ Recalculation:** If a member leaves or is auto-removed for uninstalling while a vote is open, $N$ and the majority threshold update immediately.
- **Focus-Hour Request Expiry:** Focus-Hour unlock requests remain valid for **30 minutes** or until **Focus Hours end** (whichever comes first), and are marked **Rejected** in Group Chat if unapproved when that window closes. *(See [DESIGN_AND_UI.md](./DESIGN_AND_UI.md) for Vote Card UI states.)*
- **Leave-Request Rejection vs. Dead-Group Fallback:**
  - **Explicit Rejection:** If members actively vote **Reject** (blocking majority approval), the user **does NOT automatically leave**.
  - **Dead-Group Fallback:** *Only* if a leave request receives **zero responses** (neither approval nor rejection) for **7 consecutive days**, the leave request auto-completes so a user is never permanently trapped in an abandoned group.

---

## 3. Group Chat & Push Notification Policy

| Event | Logged in Group Chat? | Sends Push Notification? |
|---|---|---|
| Normal Unlock (10s hold + slider + excuse) | **Yes (Silent log)** | **No** |
| Focus-Hour Unlock Request | **Yes (Interactive card)** | **Yes** |
| App Swap / Settings Change / Leave Request | **Yes (Interactive vote card)** | **Yes** |
| Member Leaves or Uninstalls (Auto-removed) | **Yes (System notice)** | **Yes** |
| Normal Chat Message | **Yes** | Optional standard chat ping (muteable) |

- **Push Surface:** **Mobile-only (`iOS` & `Android`)**. Desktop browser extensions (`apps/extension`) never request browser notification permissions and never send/receive push notifications; desktop users view requests and chat directly in Tab 3 (Group Chat).
- **Permission Prompt Rationale:** When asking the mobile OS for notification permission, Grain must explicitly state: *"Used to receive and approve group requests."*

### Standard System & Chat Microcopy
- **Silent Unlock Log:** `"[Name] unlocked for [X]m — \"[Excuse]\""`
- **Member Joined:** `"[Name] joined the group."`
- **Member Left:** `"[Name] left the group. Invite code rotated."`
- **Member Uninstalled:** `"[Name] was removed (app uninstalled). Invite code rotated."`
- **Solo Group Disbanded:** `"Group disbanded after 7 days with 1 member."`
- **Note Cap-Full Rejection:** `"[Name]'s note pool is full (9/9). They'll need to delete a note first."`

---

## 4. Block-Screen Note Pool (`12` Items Max)

Every time a Block Screen renders, Grain selects **1 item at random with equal weight** (`1 / (3 + K)`, where `K` is `0–9` custom notes) from a pool capped at **`12` total items**:

- **3 Built-in Preset Mode Screens** (`Roast` *or* `Supportive`, based on user setting — paired with a randomly selected meme from the 10 bundled local Gen-Z memes in [DESIGN_AND_UI.md](./DESIGN_AND_UI.md)).
- **Up to 9 Custom Saved Notes** (**Personal Notes + Group-Member Notes combined**):
  - **Format & Length:** Text + emojis only, capped at **`120` characters** (no user-uploaded images; paired with a randomly selected meme from the 10 bundled local Gen-Z memes in [DESIGN_AND_UI.md](./DESIGN_AND_UI.md)).
  - **Attribution:**
    - **Group-sent notes:** Shown directly beneath the centered message as `— [Sender Name]` or `— Anonymous` (chosen by sender when writing).
    - **Personal notes:** The attribution field is locked/grayed out and automatically displays **`— Note to self`**.
  - **Cap Enforcement:** Once a user has **9 custom saved notes**, any attempt to add another personal note or send them a new group note is **politely rejected** until space is freed.
  - **Deletion:** A user can delete **any** note (both self-written and group-sent) from their list in Settings at any time.

---

## 5. Preset Screen Copy (`Roast` & `Supportive`)

All preset screens render inside the standardized 3-zone `BlockScreenItem` template alongside the 10 bundled local WebP meme assets (`01_zuck_smile` … `10_cat_stare`, defined in [DESIGN_AND_UI.md](./DESIGN_AND_UI.md#b-the-10-bundled-local-gen-z-memes-appsmobile--appsextension)):

### Roast Mode (3 Screens)
1. **(`01_zuck_smile` — pinned)** — **"I want your data. Keep holding that button."**
2. **(Random from 10 bundled memes)** — **"Be honest: is this actually important, or are you just bored?"**
3. **(Random from 10 bundled memes)** — **"You said 'just 5 minutes' last time too. Close it before you're stuck here."**

### Supportive Mode (3 Screens)
1. **(Random from 10 bundled memes)** — **"Pause for a breath. Whatever you opened this for probably isn't worth your sand."**
2. **(Random from 10 bundled memes)** — **"Take a second. Do you still actually want to open this?"**
3. **(Random from 10 bundled memes)** — **"Future-you will be genuinely glad you closed this right now."**
