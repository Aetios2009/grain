# System Design & Privacy Architecture (Draft)

*Last updated: Prompt 3 — Grain*

## 1. Dual-Clock Pass Lifecycle (No Fragile 1-Minute Polling)

Instead of devices firing `"-1 min"` deltas every 60 seconds (which drift or double-fire on retries), Grain uses **timestamped session passes**:

```text
[Locked] ──(Hold >8s, pick e.g. 5m)──▶ [Active Pass: started_at, duration=300s]
   ▲                                              │
   │                                    (Timer hits 0 OR user taps "Stop Early")
   └──────────[Finalize Pass: refund unused, drop bottom Orb(actual_seconds)]
```

- **Concurrent Phone + Browser:** Each device starts its own pass independently and deducts `duration` from both Personal Daily and Group Weekly pools—naturally implementing the accepted double-counting rule without conflict bugs.
- **Offline Browser:** Can't browse websites offline anyway; local extension keeps domains blocked until online sync resumes.
- **5-Min Safety Floor:** Handled locally per day with a synced `floor_used_today: boolean` flag (resets midnight) so you can't burn the 5-min floor once on phone and once on laptop (or vice-versa—configurable!).

---

## 2. Budget & Ratchet Math

Let member $i$ have initial goal $G_{i,0}$ and current personal daily cap $G_i$:
1. **Personal Daily Reset (00:00 local):** $\text{PersonalRemaining}_i = G_i$.
2. **Monday Weekly Reset (00:00):**
   - If member $i$ finished the week with unused time (e.g., average daily usage $< G_i$), apply group ratchet $r \in [0\%, 25\%]$:
     $$G_i^{\text{next}} = \max\big(0.5 \cdot G_{i,0},\; G_i - r \cdot (G_i - \overline{U}_i)\big)$$
   - Group Weekly Cap updates from the new personal caps and group slider $s \in [0.50, 0.80]$:
     $$\text{GroupWeeklyCap} = s \times \sum_{i} (7 \cdot G_i^{\text{next}})$$

---

## 3. Privacy & Free-Tier Storage Boundary ($0 Supabase)

| Data | Where Stored | Why |
|---|---|---|
| Blocked app bundle IDs & website domains | **Local Device Only** | Zero surveillance of what you use |
| Personal notes & received group-member messages | **Local Device Only** | Server only relays transient message delivery, doesn't keep an archive |
| Exact app/site attached to each session orb | **Local Device Only** | Group only sees colored orb duration |
| Remaining Personal/Group seconds, pass timestamps | **Supabase Free Tier** | Real-time cross-device sync |
| Group rules, Focus Hours, active approval votes | **Supabase Free Tier** | Admin-free group enforcement |
| Anonymized session orb records (`user_id, color, seconds`) | **Supabase Free Tier** | Renders the shared Group Sand Clock |
