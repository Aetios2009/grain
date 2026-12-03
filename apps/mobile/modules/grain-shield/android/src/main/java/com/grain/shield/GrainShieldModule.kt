package com.grain.shield

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GrainShieldModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("GrainShield")

    Events("onSafetyFloorRequested", "onOpenGrainRequested")

    OnCreate {
      BlockOverlayManager.onSafetyFloorTriggered = { expiresAtMs ->
        sendEvent(
          "onSafetyFloorRequested",
          mapOf("expiresAtMs" to expiresAtMs.toDouble())
        )
      }
      BlockOverlayManager.onOpenGrainTriggered = { route ->
        sendEvent(
          "onOpenGrainRequested",
          mapOf("route" to route)
        )
      }
    }

    OnDestroy {
      BlockOverlayManager.onSafetyFloorTriggered = null
      BlockOverlayManager.onOpenGrainTriggered = null
    }

    Function("syncShieldState") {
        blockedPackages: List<String>,
        passExpiresAtMs: Double?,
        floorExpiresAtMs: Double?,
        blockScreenJson: String ->
      ShieldStateStore.saveState(
        context = context,
        blockedPackages = blockedPackages,
        passExpiresAtMs = passExpiresAtMs,
        floorExpiresAtMs = floorExpiresAtMs,
        blockScreenJson = blockScreenJson
      )
      if (ShieldStateStore.isUnlockActive(context)) {
        BlockOverlayManager.dismissOverlay(context)
      }
    }

    Function("hasUsageStatsPermission") {
      checkUsageStatsPermission(context)
    }

    Function("openUsageStatsSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }

    Function("hasOverlayPermission") {
      Settings.canDrawOverlays(context)
    }

    Function("openOverlaySettings") {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}")
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
    }

    Function("startMonitorService") {
      val intent = Intent(context, UsageMonitorService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    Function("stopMonitorService") {
      val intent = Intent(context, UsageMonitorService::class.java)
      context.stopService(intent)
      BlockOverlayManager.dismissOverlay(context)
    }

    Function("getInstalledLaunchableApps") {
      queryLaunchableApps(context)
    }
  }

  private fun checkUsageStatsPermission(ctx: Context): Boolean {
    val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        ctx.packageName
      )
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(
        AppOpsManager.OPSTR_GET_USAGE_STATS,
        Process.myUid(),
        ctx.packageName
      )
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  private fun queryLaunchableApps(ctx: Context): List<Map<String, String>> {
    val pm = ctx.packageManager
    val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }
    val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0L))
    } else {
      @Suppress("DEPRECATION")
      pm.queryIntentActivities(launcherIntent, 0)
    }

    val seen = mutableSetOf<String>()
    val apps = mutableListOf<Map<String, String>>()

    for (info in resolved) {
      val pkg = info.activityInfo?.packageName ?: continue
      if (pkg == ctx.packageName || pkg == "com.grain.app" || !seen.add(pkg)) continue
      val appInfo = info.activityInfo.applicationInfo
      val isSystemOnly =
        (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0 &&
          (appInfo.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0
      // Keep well-known user-facing preinstalled apps (e.g. YouTube, Chrome) + user apps
      val keepPreinstalled = pkg.contains("youtube") || pkg.contains("chrome")
      if (isSystemOnly && !keepPreinstalled) continue
      val label = info.loadLabel(pm)?.toString()?.trim().orEmpty().ifEmpty { pkg }
      apps.add(
        mapOf(
          "packageName" to pkg,
          "label" to label
        )
      )
    }

    return apps.sortedBy { it["label"]?.lowercase() }
  }
}
