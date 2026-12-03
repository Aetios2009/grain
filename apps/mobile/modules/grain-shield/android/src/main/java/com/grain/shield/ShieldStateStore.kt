package com.grain.shield

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class BlockScreenPayload(
  val source: String = "preset",
  val sticker: String = "ROAST",
  val mediaKey: String = "01_zuck_smile",
  val message: String = "I want your data. Keep holding that button.",
  val attribution: String = "— Roast Mode",
  val isInGroup: Boolean = false,
  val floorUsedToday: Boolean = false
)

object ShieldStateStore {
  private const val PREFS_NAME = "grain_shield_prefs"
  private const val KEY_BLOCKED_PACKAGES = "blocked_packages_json"
  private const val KEY_PASS_EXPIRES_MS = "pass_expires_ms"
  private const val KEY_FLOOR_EXPIRES_MS = "floor_expires_ms"
  private const val KEY_FLOOR_USED_DATE = "floor_used_date"
  private const val KEY_BLOCK_SCREEN_JSON = "block_screen_json"

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun todayKey(): String =
    SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  fun saveState(
    context: Context,
    blockedPackages: List<String>,
    passExpiresAtMs: Double?,
    floorExpiresAtMs: Double?,
    blockScreenJson: String
  ) {
    val arr = JSONArray()
    blockedPackages.forEach { pkg ->
      val trimmed = pkg.trim()
      if (trimmed.isNotEmpty() && trimmed != "com.grain.app") {
        arr.put(trimmed)
      }
    }

    val editor = prefs(context).edit()
    editor.putString(KEY_BLOCKED_PACKAGES, arr.toString())
    if (passExpiresAtMs != null && passExpiresAtMs > 0) {
      editor.putLong(KEY_PASS_EXPIRES_MS, passExpiresAtMs.toLong())
    } else {
      editor.remove(KEY_PASS_EXPIRES_MS)
    }

    if (floorExpiresAtMs != null && floorExpiresAtMs > 0) {
      editor.putLong(KEY_FLOOR_EXPIRES_MS, floorExpiresAtMs.toLong())
    } else {
      editor.remove(KEY_FLOOR_EXPIRES_MS)
    }

    editor.putString(KEY_BLOCK_SCREEN_JSON, blockScreenJson)

    try {
      val json = JSONObject(blockScreenJson)
      if (json.optBoolean("floorUsedToday", false)) {
        editor.putString(KEY_FLOOR_USED_DATE, todayKey())
      }
    } catch (_: Exception) {
      // Ignore malformed optional fields
    }

    editor.apply()
  }

  fun getBlockedPackages(context: Context): Set<String> {
    val raw = prefs(context).getString(KEY_BLOCKED_PACKAGES, "[]") ?: "[]"
    val result = mutableSetOf<String>()
    try {
      val arr = JSONArray(raw)
      for (i in 0 until arr.length()) {
        val pkg = arr.optString(i)
        if (pkg.isNotEmpty()) result.add(pkg)
      }
    } catch (_: Exception) {
      // Fallback empty set
    }
    return result
  }

  fun getPassExpiresAtMs(context: Context): Long =
    prefs(context).getLong(KEY_PASS_EXPIRES_MS, 0L)

  fun getFloorExpiresAtMs(context: Context): Long =
    prefs(context).getLong(KEY_FLOOR_EXPIRES_MS, 0L)

  fun isUnlockActive(context: Context, nowMs: Long = System.currentTimeMillis()): Boolean {
    val activeUntil = maxOf(getPassExpiresAtMs(context), getFloorExpiresAtMs(context))
    return nowMs < activeUntil
  }

  fun isFloorUsedToday(context: Context): Boolean {
    val savedDate = prefs(context).getString(KEY_FLOOR_USED_DATE, null)
    if (savedDate == todayKey()) return true
    return getBlockScreenPayload(context).floorUsedToday
  }

  fun activateLocalSafetyFloor(context: Context, nowMs: Long = System.currentTimeMillis()): Long {
    val expiresAtMs = nowMs + 300_000L // 5 minutes untracked safety floor
    prefs(context).edit()
      .putLong(KEY_FLOOR_EXPIRES_MS, expiresAtMs)
      .putString(KEY_FLOOR_USED_DATE, todayKey())
      .apply()
    return expiresAtMs
  }

  fun getBlockScreenPayload(context: Context): BlockScreenPayload {
    val raw = prefs(context).getString(KEY_BLOCK_SCREEN_JSON, null) ?: return BlockScreenPayload()
    return try {
      val obj = JSONObject(raw)
      BlockScreenPayload(
        source = obj.optString("source", "preset"),
        sticker = obj.optString("sticker", "ROAST"),
        mediaKey = obj.optString("mediaKey", "01_zuck_smile"),
        message = obj.optString("message", "I want your data. Keep holding that button."),
        attribution = obj.optString("attribution", "— Roast Mode"),
        isInGroup = obj.optBoolean("isInGroup", false),
        floorUsedToday = obj.optBoolean("floorUsedToday", false)
      )
    } catch (_: Exception) {
      BlockScreenPayload()
    }
  }
}
