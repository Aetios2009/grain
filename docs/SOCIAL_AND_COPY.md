# Group Governance, Messaging & Copy Specification

This file is the single source of truth for **group membership rules, admin-free voting math, invite codes, chat/notification policies, the 12-item block-screen pool, and preset Roast/Supportive copy**.

---

## 1. Group Membership & Invite Codes

- **One Group Max:** A user may belong to **at most 1 group** at a time (no separate friends list, no multi-group switching, no 1-on-1 DMs outside Group Chat).
- **Admin-Free Design:** Every member has equal standing; nobody can unilaterally soften rules or kick members.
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

### Leave-Request Rejection vs. Dead-Group Fallback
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

- **Permission Prompt Rationale:** When asking the OS for notification permission, Grain must explicitly state: *"Used to receive and approve group requests."*

---

## 4. Block-Screen Note Pool (`12` Items Max)

Every time a Block Screen renders, Grain selects **1 item at random with equal weight** from a pool capped at **`12` total items**:

- **3 Built-in Preset Mode Screens** (`Roast` *or* `Supportive`, based on user setting — includes image/artwork).
- **Up to 9 Custom Saved Notes** (**Personal Notes + Group-Member Notes combined**):
  - **Format:** Text + emojis only (no user-uploaded images).
  - **Attribution:** Shown directly beneath the centered message on the Block Screen as either `— [Sender Name]` or `— Anonymous` (chosen by sender when writing).
  - **Cap Enforcement:** Once a user has **9 custom saved notes**, any attempt to add another personal note or send them a new group note is **politely rejected** until space is freed.
  - **Deletion:** A user can delete **any** note (both self-written and group-sent) from their list in Settings at any time.

---

## 5. Preset Screen Copy (`Roast` & `Supportive`)

All preset screens render inside the standardized centered-text Block Screen class alongside custom artwork/images:

### Roast Mode (3 Screens)
1. *(Illustration/photo of Mark Zuckerberg smiling)* — **"I want your data. Keep holding that button."**
2. *(Visual artwork)* — **"Your attention span has a shorter half-life than a TikTok trend. Put the phone down."**
3. *(Visual artwork)* — **"You just spent 10 seconds holding a button to prove you have zero impulse control. Group tank remembers."**

### Supportive Mode (3 Screens)
1. *(Visual artwork)* — **"Pause for a breath. Whatever you opened this for probably isn't worth your sand."**
2. *(Visual artwork)* — **"Every minute you save stays in the glass for later—and keeps your group above water."**
3. *(Visual artwork)* — **"Future-you will be genuinely glad you closed this tab right now."**
