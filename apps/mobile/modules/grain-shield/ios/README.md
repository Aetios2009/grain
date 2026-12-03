# iOS Shielding Module (Post-MVP Deferred Target)

iOS enforcement is deferred for MVP to keep distribution `$0` without an Apple Developer Program membership.

When enabling iOS post-MVP, implement a Swift Expo Module (`GrainShieldModule.swift`) backed by Apple Screen Time & Push APIs:

1. **`FamilyControls` (`AuthorizationCenter.shared.requestAuthorization(for: .individual)`):**
   - Presents Apple's native `FamilyActivityPicker` and serializes the opaque `FamilyActivitySelection` token into `user_private_settings.blocked_ios_tokens`.
2. **`ManagedSettings` (`ManagedSettingsStore`):**
   - Applies shields to `selection.applicationTokens` and `selection.webDomainTokens` whenever no active pass or 5-minute Safety Floor covers `now`.
3. **`ShieldConfiguration` & `ShieldAction` App Extensions:**
   - Renders the exact 3-zone Pop-Zine `BlockScreenItem` (10 bundled WebP memes, centered quote + attribution, `5-Minute Safety Floor` / `USED TODAY`, and `Open Grain` deep-link action).
4. **`DeviceActivity` (`DeviceActivityCenter` + `DeviceActivityMonitor`):**
   - Schedules unlock expiry intervals and re-applies `ManagedSettingsStore` shields immediately when a pass or 5-minute Safety Floor ends.
5. **`APNs` (`device_tokens` with `platform = 'ios'`):**
   - Registers the `APNs` token in `device_tokens` for Group Request pushes and daily silent `check-device-health` (`content-available: 1`) uninstall checks.
