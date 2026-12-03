# Design, Visuals & UI Specification

This file is the single source of truth for **Grain's locked design system, color governance, grain texture rules, neo-brutalist motion physics, Sand Clock logo/model/physics, 10-second hold choreography, 10-meme pool, and every screen, modal, and state across Mobile & Browser Extension**.

---

## 0. Locked Design System — **Pop-Zine Neo-Brutalism (Cream & Tangerine)**

Future threads and UI implementations must follow this exact visual language without needing reference images:

### A. Vibe & Visual Identity
Expressive, high-contrast **2D cel-shaded comic-zine neo-brutalism**—warm, playful, and unapologetic (Snitch-level personality on a breathable cream paper canvas; never sterile wellness minimalism and never blurry AI gradients).

### B. 3-Tier Color Governance (How Many Colors Stay Consistent)
Grain accommodates bright member colors without turning chaotic by enforcing a strict **60 / 30 / 10** split:
1. **60% Quiet Cream & Ink (Structure & Surfaces):**
   - **Primary Canvas:** `#FAF7EE` (Warm Cream Paper — main screen backdrop with generous whitespace)
   - **Elevated Card / Surface:** `#FFFDF7` (Soft Ivory — chat bubbles, poll cards, stat cards, settings rows)
   - **Muted Surface:** `#EAE4D3` (Warm Stone — progress track backgrounds, inactive pills, locked/disabled buttons)
   - **Ink / Outlines / Hard Shadows / Display Type:** `#1E152A` (Deep Plum-Black)
   - **Muted Text:** `#5C5468` (Plum Slate — attributions, timestamps, secondary hints)
2. **30% Brand Chrome (Action & Time Readouts):**
   - **Primary Hero (`#FF5C00` Electric Tangerine):** Active bottom-tab fill, top-bulb sand in Personal Clock & Group Clock, primary CTAs (`Open Grain`, `Start Pass`), `LIVE` stickers.
   - **Secondary Readout (`#00C2FF` Acid Sky):** Time-remaining pill badges (`11h 42m LEFT`, `1h 18m LEFT TODAY`), Group Streak card, active timeframe pill, `YES` poll buttons.
   - **Semantic Status:** Accepted / Positive (`#10B981` Mint or `#00C2FF`), Warning / Roast Highlight (`#F59E0B` Marigold), Rejected / Destructive (`#EF4444` Crimson).
3. **10% Member Identity Palette (8 Curated Swatches):**
   - Each user picks **1 personal Sand/Orb color** from a curated 8-swatch palette tuned for `#1E152A` ink contrast:
     - Acid Sky `#00C2FF`, Electric Tangerine `#FF5C00`, Cobalt Blue `#2563EB` *(white inner monogram)*, Marigold `#F59E0B`, Hot Pink `#EC4899`, Emerald `#10B981`, Electric Violet `#8B5CF6` *(white inner monogram)*, Coral Red `#EF4444`.
   - **Strict Scoping Rule:** A member's identity color appears **only** on: (1) their square avatar frame + overlapping name pill, (2) their bottom session orbs, (3) their rank bar in Statistics, and (4) their tiny voter chip on poll cards.

### C. Borders, Hard Shadows & Shape Language
- **Uniform Ink Strokes:** `2.5px solid #1E152A` on primary cards, hourglass frame, readout pills, buttons, and bottom tab bar top border; `2px solid #1E152A` on avatars, chat bubbles, and compact badges; `1.5px solid #1E152A` on mini voter chips and inner progress tracks.
- **Hard-Offset Solid Shadows (Zero Blur):** `4px 4px 0px #1E152A` on device/hero containers, `3px 3px 0px #1E152A` on primary cards, CTAs, and readout pills, `2px 2px 0px #1E152A` on avatars and chat bubbles.
- **Radii:** Cards `14px–16px`, buttons `12px–14px`, square member avatars `8px–10px` (with bottom-overlapping name pill `5px`), readout & sticker pills `9999px`.
- **Tilted Sticker Badges:** Compact uppercase pills rotated `6°–8°` (`LIVE`, `WEEK`, `ROAST`) overlapping the top-right corner of section headers or media cards.

### D. Typography
- **Display Headers & Pill Readouts:** Heavy condensed uppercase sans-serif (*Anton* / *Barlow Condensed ExtraBold* / *Oswald Heavy*, `-0.02em` tight tracking, `1.0` line-height) for screen titles (`GROUP CLOCK`, `PERSONAL`, `STATISTICS`), member avatar name pills (`MAYA`, `LEO`), and time pills (`11h 42m LEFT`).
- **UI & Body:** Bold geometric sans-serif (*Plus Jakarta Sans* / *SF Pro* Semibold & Bold) with `tabular-nums` for countdowns (`04:59`, `10.0s`) and slider durations.

### E. Minimal, Noticeable Grain Texture System
Grain uses tactile print-style noise **sparingly in 3 intentional places** (never on body text, chat bubbles, or form inputs so legibility stays crisp):
1. **Paper Canvas Overlay (`2.5%–3.5%` opacity):** Static high-frequency SVG `feTurbulence` (`baseFrequency="0.85"`, `numOctaves="3"`, `mix-blend-mode: multiply`) across the `#FAF7EE` screen background so the cream feels like warm risograph paper rather than flat white.
2. **Inside Top-Bulb Sand:** Procedural fine stipple/grain shader inside the sand fill (dark `#1E152A` micro-specks near the lower slope/funnel, matching the Master style) giving the sand physical weight.
3. **Block Screen Meme Frame & Sticker Accents (`5%` opacity):** Subtle halftone/grain overlay behind the meme media box (`#F59E0B`) and streak cards for zine-poster texture.

### F. Neo-Brutalist Motion & Press Physics
Motion is **mechanical, snappy, and spring-free** (zero mushy fade-blurs or floaty bounces):
- **Tactile Press-Down (`90ms ease-out`):** On press, interactive buttons, poll options, and cards translate down-right by their shadow offset (`translate(3px, 3px)`) while their hard shadow collapses to `0px 0px`, mimicking a physical hardware key click.
- **Sheet & Modal Transitions (`180ms cubic-bezier(0.2, 0.9, 0.3, 1)`):** Bottom sheets slide straight up with crisp `2.5px` top borders; tab switches swap immediately (`0ms` crossfade) while the solid `#FF5C00` active tab block snaps horizontally (`140ms`).
- **Reduced Motion (`prefers-reduced-motion`):** Disables layout-shifting transforms and sand particle motion while preserving instant color/state feedback.

---

## 1. Brand Logo, App Icon & The Sand Clock Model

### A. App Icon & Logo Mark
The **Sand Clock itself is Grain's logo and app icon**:
- **App Icon (`1024×1024`):** `#FAF7EE` warm cream rounded square (with subtle `3%` paper grain), centered 2D cel-shaded hourglass (`#1E152A` thick `2.5px`-scaled caps and outline, `#E6F4FA` glass with crisp white specular arc, `#FF5C00` top sand pouring a thin stream onto 3 stacked `#FF5C00` / `#00C2FF` / `#F59E0B` cel-shaded orbs at the bottom).
- **Wordmark:** `GRAIN` in heavy condensed `#1E152A` uppercase paired beside the compact hourglass glyph.

### B. Rendering Architecture (Cross-Platform Parity)
- **Mobile (`apps/mobile`):** Rendered at 60–120fps using **React Native Skia** (`@shopify/react-native-skia` + Reanimated worklets) for crisp 2D cel-shaded vector paths, stipple grain shaders, and smooth falling sand. *(Chosen over Rive because Rive cannot run dynamic multi-session non-overlapping circle stacking at runtime.)*
- **Browser Extension (`apps/extension`):** Rendered using **HTML5 Canvas / SVG** sharing the **exact same deterministic layout & packing math** from `packages/shared`.

### C. Unboxed Hourglass & Zero-Bounce / Zero-Overlap Stacked Orbs
- **Unboxed Canvas Placement:** On Tab 1 and Tab 2, the hourglass floats **directly on the `#FAF7EE` canvas** (no outer card box around it).
- **Top Bulb (Remaining Budget):** Smooth curved sand meniscus tilted slightly as if alive, filled with `#FF5C00` cel-shaded sand + subtle dark stipple grain near the neck. Height maps directly to `remaining_seconds / cap_seconds`.
- **Neck & Falling Stream:** While any unlock pass is active (yours or another member's in Group View), fine grains fall continuously at **one steady, calm rate** (never doubled or stacked when multiple members run concurrently).
- **Zero-Overlap, Zero-Bounce Stacked Orbs (Bottom Bulb):**
  - When a pass finishes (or stops early), its fallen sand coalesces into **1 cel-shaded circular orb** (with `2px #1E152A` outline + crisp white specular dot) whose radius scales proportionally with `actual_seconds`.
  - **Deterministic Circle-Stacking Solver (`packages/shared`):** Uses constrained gravity + iterative circle-to-circle and circle-to-bulb-wall distance clamping (`restitution = 0.0`). Orbs **never bounce, never jitter, and never overlap**—even while descending from the neck, a new orb glides straight along its computed resting column and locks cleanly onto the stack below.
- **Tap-to-Inspect Any Orb:** Tapping any bottom orb pops up a crisp `2px #1E152A`-bordered tooltip (`3px` hard shadow) showing **only `[Member Name]` and `[Exact Duration]`** (e.g., `Maya • 14m 20s`). *No app or website name is ever saved or displayed, even for your own orbs.*

### D. Clock Interactions & The 10-Second Hold Choreography
1. **Quick Tap on Top Bulb / Glass (Playful Micro-Feedback):** Tapping the hourglass quickly (without holding) triggers a crisp `160ms` **sand-surface ripple** (the top sand meniscus dips slightly and levels back out with a light haptic tick). Bottom stacked orbs remain firmly locked in place.
2. **10-Second Continuous Hold-to-Unlock (Clock-Only Hold — Zero Extra Rings):**
   - **Trigger Target:** The **Sand Clock itself** is the sole holdable object (no extra outer rings or separate hold buttons). A crisp `2px` hard-offset shadow beneath the hourglass base and a subtle micro-caption below the readout pill (`"HOLD CLOCK 10s TO UNLOCK"`) make it unmistakably clear the clock is press-and-hold interactive when `remaining_seconds > 0` and outside Focus Hours.
   - **0.0s (Engage):** Hourglass shifts down `2px` (collapsing its base shadow like a physical button), and the readout pill switches to a live monospace countdown (`10.0s`).
   - **0.0s → 10.0s (Continuous Hold):** Instead of adding an outer ring, a vibrant **Electric Tangerine (`#FF5C00`) → Acid Sky (`#00C2FF`)** progress stroke sweeps directly **along the hourglass's own `2.5px` glass outline** clockwise (`linear`), while top-bulb sand funnels/vibrates toward the neck and the device fires a crisp **haptic pulse every `1.0s`** (`9.9s … 0.0s`).
   - **Early Release (< 10.0s):** Instant `120ms` snap-back of the glass-outline sweep to `0%`, brief `±4px` horizontal shake on the hourglass, and a tilted `"HOLD FULL 10s"` sticker nudge.
   - **10.0s (Complete):** Heavy haptic thud + brief `#00C2FF` `"UNLOCK READY"` flash (`100ms`) → **Unlock Pass Sheet** slides straight up (`180ms`).

---

## 2. 4-Tab App Layout & Browser Extension Parity

Both **Mobile (`apps/mobile`)** and **Browser Extension (`apps/extension`, `~380×640px` popup/corner overlay)** render the exact same 4-tab layout with a `#FAF7EE` bottom bar (`2.5px #1E152A` top border, `2px` line icons, solid `#FF5C00` full-height active tab block):

### Tab 1 — Personal Clock
- **Header:** Bold condensed uppercase `PERSONAL` on the left; **your own square color-framed profile picture** (`34×34px`, `8px` radius, `2px #1E152A` border + `2px` hard shadow) in the top-right corner as the **Settings** entry *(no gear icon)*.
- **Centerpiece:** Unboxed **Personal Daily Sand Clock** (single-color sand & orbs in your chosen Sand/Orb color, or `#FF5C00` default) + chunky Acid Sky pill below (`1h 18m LEFT TODAY`).
- **Active Pass State:** While your pass is running, a sticky `#FF5C00` pill card beneath the header displays the live `tabular-nums` countdown (`07:42`) + a chunky Ivory **`STOP EARLY`** button (collapses shadow on press, locks immediately, refunds unused seconds, and drops the orb sized to `actual_seconds`).

### Tab 2 — Group Clock
- **Header:** Bold condensed `GROUP CLOCK` + tilted `#FF5C00` `LIVE` sticker badge (when any member has an active pass).
- **Top Member Avatar Strip:** Horizontal row of every *other* group member's **square rounded-corner avatar** (`8px` radius, `2px #1E152A` border, `2px` hard shadow, filled with their personal color) with their uppercase **name pill overlapping the bottom edge** *(excludes your own avatar; 1 group max)*.
  - **Default Avatar:** Imported from Google profile photo by default (falling back to bold 1-letter monogram in their Sand/Orb color), changeable in Settings.
  - **Tapping a Member's Avatar → Member Inspection Sheet:** Slides up a `#FAF7EE` sheet showing:
    1. Member's square colored avatar + display name + current Personal Daily Streak.
    2. **Their Personal Daily Sand Clock** (read-only view of their remaining sand today + today's orbs).
    3. **Send Note Composer:** Ivory `#FFFDF7` input (`120` chars max, text + emojis only, live counter `0/120`), chunky **Signed (`— [Your Name]`) / Anonymous (`— Anonymous`)** toggle pill, and **`SEND NOTE`** CTA (handles `9/9` note-cap rejection gracefully with inline banner).
- **Main Canvas:** Larger unboxed **Group Weekly Sand Clock** showing shared weekly sand + all members' stacked color-coded orbs + chunky Acid Sky pill (`11h 42m LEFT`).
- **Solo State (Not in a Group):** Both Tab 2 and Tab 3 display the **Create / Join Group** view (`#FAF7EE` canvas with 2 chunky `#FFFDF7` cards: **Join with Invite Code** monospace input + **Create a Group** configuring `50%–80%` slider, `0%–25%` ratchet slider, and Focus Hours). Joining/creating routes directly to Tab 2.

### Tab 3 — Group Chat
- **Header:** Bold condensed `GROUP CHAT` + tilted `N LIVE` member count sticker.
- **Message Stream (Only Messaging Space — No 1-on-1 DMs):**
  1. **Silent Unlock Confession Pills:** Centered compact `#FFFDF7` pill (`1.5px #1E152A` border): `"MAYA UNLOCKED 12m • \"Catch-up\""` (shows the user's preset excuse or custom 120-char reason; emits zero push alerts).
  2. **Normal Text + Emoji Bubbles:** Left/right aligned `#FFFDF7` bubbles (`2px #1E152A` border + `2px` shadow) paired with the sender's mini `26×26px` square colored avatar.
  3. **Interactive Yes / No Poll Cards:** `#FFFDF7` card (`2.5px #1E152A` border, `3px` shadow) with a colored category tag (`FOCUS REQUEST`, `APP SWAP`, `LIMIT CHANGE`, `GROUP RULE`, `LEAVE REQUEST`), clear bold prompt, chunky **`YES`** (`#00C2FF`) and **`NO`** (`#FAF7EE`) buttons, and a row of mini square colored voter chips (`2 / 3 VOTED`). Once decided or expired, the card **floods with solid `#00C2FF` (Accepted) or `#FFE4E6`/`#EF4444` (Rejected)** and locks with a bold `ACCEPTED` / `REJECTED` stamp *(voting rules in [SOCIAL_AND_COPY.md](./SOCIAL_AND_COPY.md))*.
  4. **System Notices:** Centered `#F59E0B` bordered banner for member joins, departures, or objective `APNs`/`FCM` uninstall removals + invite rotation.
- **Sticky Composer:** Bottom `#FFFDF7` text + emoji bar with solid `#FF5C00` send button.

### Tab 4 — Statistics
- **Header:** Bold condensed `STATISTICS` (auto-titles `PERSONAL STATS` when solo) + tilted Acid Sky timeframe sticker (`WEEK`).
- **Timeframe Segmented Row:** 4 chunky `#FFFDF7` pills (`TODAY`, `WEEK`, `MONTH`, `ALL`), active pill highlighted in `#00C2FF` with `2px` hard shadow.
- **Constant Streak Cards (Side-by-Side):**
  - Left (`#F59E0B` Marigold): `PERSONAL STREAK` (`9 DAYS 🔥`).
  - Right (`#00C2FF` Acid Sky): `GROUP STREAK` (`3 WKS ⚡`) *(hidden when solo)*.
- **Creative Ranked Member Comparison Cards:** Rather than plain text rows, each member renders as a tactile `#FFFDF7` ranked card (`#1`, `#2`, `#3`… sorted from least-to-most time unlocked in the selected window) featuring their **square colored avatar**, name + `LEAST USED` badge for `#1`, total duration (`tabular-nums`), and a `2px #1E152A`-outlined proportional fill bar in their Sand/Orb color.
- **Deliberate Omission:** Never show fabricated vanity metrics like *"Total time saved all time."*

---

## 3. Personal & Group Settings Page (Full Spec)

Opened by tapping **your square profile picture** in Tab 1's top-right header (`180ms` slide-in with `← BACK` pill):

1. **Profile & Identity Card (`#FFFDF7`, `2.5px #1E152A` border):**
   - Large `64×64px` square avatar preview with `CHANGE PHOTO` / `USE MONOGRAM` actions.
   - Editable **Display Name** input.
   - **8-Swatch Sand/Orb Color Picker:** Row of chunky `32×32px` colored squares (`2px` border); selected swatch shows a thick `#1E152A` inner check + `3px` offset shadow.
2. **Daily Limit Card (`30 min/day` – `4 hrs/day`):**
   - Chunky stepped slider + live readout pill.
   - **Asymmetric Rule Indicator:** Lowering shows an instant `"APPLIES IMMEDIATELY"` `#00C2FF` tag; raising shows `"REQUIRES 1 GROUP APPROVAL"` (or `"APPLIES NEXT MONDAY"` if solo) and submits a Tier-2 vote card on save.
3. **Tone Mode Toggle:** Segmented 2-way switch (`ROAST MODE` in `#FF5C00` vs. `SUPPORTIVE MODE` in `#00C2FF`) with a 1-line sample preview.
4. **Blocked Apps & Sites Manager:**
   - Searchable/scrollable list of blocked apps/domains (`0` paywalls, unlimited items).
   - **Add App/Site:** Instant (`0` approvals — Tier 1).
   - **Swap / Remove App/Site:** Displays a `#F59E0B` notice (`"Swapping/removing requires 1 group approval — app names stay private"`); tapping triggers a Tier-2 anonymous-app vote card in Group Chat.
5. **Saved Block-Screen Notes (`X / 9` Counter):**
   - Lists up to `9` custom notes (personal + group-received) with attribution (`— Note to self`, `— Maya`, `— Anonymous`) and a crisp 1-tap **`DELETE`** trash button.
   - Inline **`+ ADD NOTE TO SELF`** input (`120` chars max, disabled when `9/9` full).
6. **Group Rules & Membership Section *(Visible Only When In a Group)*:**
   - **Group Weekly Cap (`50%–80%` slider)** & **Monday Shrink Ratchet (`0%–25%` slider):** Tightening applies immediately (Tier 1); loosening submits a Tier-3 Majority (`⌊N/2⌋ + 1`) poll card.
   - **Group Focus Hours:** Time-window rows + weekday pills (adding schedules is instant; loosening/removing triggers Tier-3 vote).
   - **Invite Code Card:** Bold monospace code (`GRAIN-8K4P`) + **`COPY CODE`** button + helper note (*"Auto-rotates if anyone leaves or uninstalls"*).
   - **Leave Group Button:** Crimson-outlined danger button (`#EF4444`) with confirmation modal explaining Tier-3 majority vote + 7-day no-response dead-group fallback.

---

## 4. Onboarding Flow (8 Steps)

Fast, high-craft `#FAF7EE` wizard with a top segmented progress bar (`8` chunky steps, `#FF5C00` filled):

1. **Google Sign-In:** Hero Sand Clock logo mark, 1-line anti-surveillance pitch, and chunky `#FFFDF7` **`CONTINUE WITH GOOGLE`** CTA (imports profile photo only; never auto-imports display name).
2. **Name & Sand/Orb Color Picker:** Live preview of your square colored avatar card (`YOU` pill) updating instantaneously as you type your name and tap any of the 8 Sand/Orb color swatches.
3. **"How It Works" Animated Visual Explainer:** High-craft **3-beat interactive/animated sequence** directly on the cream canvas:
   - *Beat 1:* Personal Daily hourglass pouring into a larger Group Weekly hourglass (`50%–80%` tank visual).
   - *Beat 2:* Monday `00:00` reset sweep showing the `0%–25%` shrink ratchet tightening unused restraint.
   - *Beat 3:* Full-color `5m` untracked Safety Floor badge popping cleanly out of an empty `0:00` hourglass.
4. **"How to Unlock" Interactive Walkthrough:** Mini hands-on Sand Clock sandbox letting the user feel a quick `2s` demo hold → drag the `1m–20m` slider → see dual clocks drain before their first real block.
5. **Daily Limit Prompt:** Headline **"WHAT DO YOU WANT YOUR DAILY LIMIT TO BE?"** with chunky `30m – 4h` slider and live Sand Clock fill preview *(never asks for "current daily hours")*.
6. **Tone Selection:** Two side-by-side selectable `#FFFDF7` cards (`ROAST` with `#FF5C00` sticker vs. `SUPPORTIVE` with `#00C2FF` sticker) showing real sample copy.
7. **Blocked Apps & Sites Picker:** Native OS app picker (`FamilyControls` / Android list) + domain chips (`instagram.com`, `tiktok.com`, `youtube.com`, `x.com`, etc.), unlimited selection.
8. **Notification Permission Prompt:** Clean `#FFFDF7` explainer card stating *"Used to receive and approve group requests"* before firing the OS permission sheet. *(Group setup is intentionally omitted here—users join/create a group later from Tab 2 or Tab 3.)*

---

## 5. Standard Block Screen (`BlockScreenItem`), Desktop `block.html` & 10 Gen-Z Memes

### A. Single 3-Zone Template (`BlockScreenItem`)
Used uniformly across iOS (`ShieldConfiguration`), Android overlay, and Browser Extension (`block.html`):
1. **Top Media Slot (`mediaKey`):** `#F59E0B` framed card (`2.5px #1E152A` border, `3px` hard shadow, `5%` zine grain backdrop) displaying **1 randomly selected Gen-Z meme** from the 10-item local bundle below—for **both** preset screens and custom notes—with a tilted corner sticker (`ROAST` / `SUPPORTIVE` / `NOTE`).
2. **Middle Content:** Centered bold message (`120` chars max for custom notes) in `#1E152A` with muted attribution directly underneath (`— Roast Mode`, `— Supportive Mode`, `— [Sender Name]`, `— Anonymous`, or `— Note to self`).
3. **Bottom Action Footer (Always the Same 2 Stacked Buttons):**
   - **Secondary (`#FFFDF7` Ivory, `2.5px` border):** **`5-Minute Safety Floor`** (starts the **full-color**, untracked 5-minute pass immediately; turns locked/muted `#EAE4D3` `"USED TODAY"` once spent).
   - **Primary (`#FF5C00` Tangerine, `2.5px` border, `3px` shadow):** **`Open Grain`** (deep-links into Tab 2 Group Clock, or Tab 1 if solo).
- **Desktop Browser (`block.html`):** Covers `100vw × 100vh` on `#FAF7EE` with subtle `3%` paper grain and centers the `max-width: 420px` 3-zone card (`?target=` stays local and redirects back on unlock or 5-min floor).
- **Active 5-Minute Safety Floor State:** Full color (zero grayscale filter), crisp floating/header countdown pill (`4:59`), hard-locks immediately at `0:00` with zero Group Chat log and zero orb dropped.

### B. The 10 Bundled Local Gen-Z Memes (`apps/mobile` & `apps/extension`)
All 10 images are bundled locally as lightweight `WebP`/`PNG` assets (`~40–80KB` each) with crisp `1:1` or `4:3` framing inside the `#F59E0B` media slot:

| `mediaKey` | Meme Reference | Visual Vibe / Why It Fits |
|---|---|---|
| `01_zuck_smile` | **Mark Zuckerberg awkward smile** | Pairs directly with *"I want your data. Keep holding that button."* |
| `02_side_eye_chloe` | **Side-Eyeing Chloe** | Pure skeptical judgment the instant you open a blocked app. |
| `03_disappointed_fan` | **Disappointed Cricket Fan (hands on hips)** | Silent group disappointment staring straight back at you. |
| `04_doge_bonk` | **Cheems / Bonk Doge** | Playful *"go to focus jail"* anti-doomscroll energy. |
| `05_elmo_fire` | **Elmo Rise / Fire** | Unhinged chaotic group-tank panic energy. |
| `06_kermit_tea` | **Kermit Sipping Tea** | *"But that's none of my business"* roast-mode smugness. |
| `07_harold_pain` | **Hide the Pain Harold** | Forced smile while fighting the urge to scroll. |
| `08_spiderman_point` | **Spider-Man Pointing** | Calling out everyone in the group for draining the tank. |
| `09_stonks_guy` | **Meme Man ("Timeless")** | Surreal Gen-Z irony for productivity / Roast screens. |
| `10_cat_stare` | **Deadpan Judging Cat Stare** | Blank, unblinking camera stare that breaks scrolling autopilot. |

---

## 6. In-App Unlock Pass Sheet & Alternate States

1. **Normal Unlock (`remaining_seconds > 0` & Outside Focus Hours):**
   - Triggered by the **10-second continuous hold** on the Sand Clock.
   - **Live-Animated Side-by-Side Clocks:** Personal Sand Clock (`#FF5C00` sand) and Group Sand Clock (`#00C2FF` sand) render side-by-side inside `#FFFDF7` cards; dragging the **`1m–20m` Acid Sky slider** (starts at `1m`, capped at `min(20m, personal_remaining, group_remaining)`) **live-animates sand actively draining** proportionally out of both top bulbs with falling streams!
   - **Excuse Picker + Optional 120-Char Custom Reason:** User taps 1 of the 5 preset excuses *or* types an optional **`120`-character custom text + emoji reason** in the `#FFFDF7` input below (`0/120`), then taps **`START [X]m PASS`** (`#FF5C00`). The chosen excuse or custom reason logs silently to Group Chat.
2. **During Group Focus Hours (`remaining_seconds > 0`):**
   - Tapping/opening Grain skips the 10s hold and shows **`REQUEST TIME`** (`1m–20m` slider + 5 preset excuses or optional `120`-char custom text + emojis) → submits a live Yes/No poll card to Group Chat requiring `1` approval.
3. **Zero Sand (`personal_remaining == 0` or `group_remaining == 0`):**
   - Starting a new pass is disabled with a clear `#EAE4D3` locked banner (`"OUT OF SAND — RESETS AT 00:00"` / `"MONDAY 00:00"`). Only the **5-Minute Safety Floor** on the Block Screen remains available if unused today.

---

## 7. Browser Extension Parity (`apps/extension`)
- **Popup / Corner Container:** Fixed `380×640px` `#FAF7EE` shell with the exact 4-tab bar, Skia-matched Canvas/SVG Sand Clock, and identical design tokens.
- **Incognito Reminder Banner:** If Incognito enforcement is off, a dismissible `#F59E0B` top strip nudges the user to enable *"Allow in Incognito"* in browser extension settings.
