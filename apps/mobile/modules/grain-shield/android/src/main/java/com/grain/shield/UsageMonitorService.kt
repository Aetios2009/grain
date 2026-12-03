package com.grain.shield

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings

/**
 * Lightweight Foreground Service that checks UsageStatsManager every 500ms
 * ONLY while PowerManager.isInteractive is true. Pauses immediately when
 * ACTION_SCREEN_OFF fires and resumes on ACTION_SCREEN_ON / ACTION_USER_PRESENT.
 */
class UsageMonitorService : Service() {

  companion object {
    private const val CHANNEL_ID = "grain_shield_monitor"
    private const val NOTIFICATION_ID = 4102
    private const val POLL_INTERVAL_MS = 500L
    private const val QUERY_WINDOW_MS = 2000L
  }

  private val handler = Handler(Looper.getMainLooper())
  private var screenReceiver: ScreenStateReceiver? = null
  private var isPolling = false
  private var lastForegroundPackage: String? = null

  private val pollRunnable = object : Runnable {
    override fun run() {
      if (!isPolling) return
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      if (!pm.isInteractive) {
        pausePolling()
        return
      }
      evaluateForegroundPackage()
      handler.postDelayed(this, POLL_INTERVAL_MS)
    }
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannel()
    startForeground(NOTIFICATION_ID, buildNotification())
    registerScreenReceiver()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    if (pm.isInteractive) {
      resumePolling()
    }
    return START_STICKY
  }

  override fun onDestroy() {
    pausePolling()
    unregisterScreenReceiver()
    BlockOverlayManager.dismissOverlay(this)
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun registerScreenReceiver() {
    if (screenReceiver != null) return
    val receiver = ScreenStateReceiver { interactive ->
      if (interactive) {
        resumePolling()
      } else {
        pausePolling()
      }
    }
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_USER_PRESENT)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      registerReceiver(receiver, filter)
    }
    screenReceiver = receiver
  }

  private fun unregisterScreenReceiver() {
    val receiver = screenReceiver ?: return
    try {
      unregisterReceiver(receiver)
    } catch (_: Exception) {
      // Receiver already unregistered
    } finally {
      screenReceiver = null
    }
  }

  private fun resumePolling() {
    if (isPolling) return
    isPolling = true
    handler.removeCallbacks(pollRunnable)
    handler.post(pollRunnable)
  }

  private fun pausePolling() {
    isPolling = false
    handler.removeCallbacks(pollRunnable)
  }

  private fun evaluateForegroundPackage() {
    val blocked = ShieldStateStore.getBlockedPackages(this)
    if (blocked.isEmpty()) {
      BlockOverlayManager.dismissOverlay(this)
      return
    }

    val now = System.currentTimeMillis()
    val foregroundPkg = queryLatestForegroundPackage(now) ?: lastForegroundPackage
    if (foregroundPkg != null) {
      lastForegroundPackage = foregroundPkg
    }

    if (foregroundPkg == null || foregroundPkg == "com.grain.app") {
      BlockOverlayManager.dismissOverlay(this)
      return
    }

    if (blocked.contains(foregroundPkg) && !ShieldStateStore.isUnlockActive(this, now)) {
      if (Settings.canDrawOverlays(this)) {
        BlockOverlayManager.showOverlay(this, foregroundPkg)
      }
    } else {
      BlockOverlayManager.dismissOverlay(this)
    }
  }

  private fun queryLatestForegroundPackage(nowMs: Long): String? {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager ?: return null
    val events = usm.queryEvents(nowMs - QUERY_WINDOW_MS, nowMs) ?: return null
    val event = UsageEvents.Event()
    var latestPkg: String? = null
    var latestTs = 0L

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val isForegroundEvent =
        event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND ||
          (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            event.eventType == UsageEvents.Event.ACTIVITY_RESUMED)
      if (isForegroundEvent && event.timeStamp >= latestTs) {
        latestTs = event.timeStamp
        latestPkg = event.packageName
      }
    }
    return latestPkg
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Grain Shield",
        NotificationManager.IMPORTANCE_MIN
      ).apply {
        description = "Keeps your Grain block screen ready when opening blocked apps."
        setShowBadge(false)
      }
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      nm.createNotificationChannel(channel)
    }
  }

  private fun buildNotification(): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    val pendingIntent = if (launchIntent != null) {
      PendingIntent.getActivity(
        this,
        0,
        launchIntent,
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
      )
    } else null

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    return builder
      .setContentTitle("Grain Shield Active")
      .setContentText("Protecting your daily & group sand balance.")
      .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
      .setOngoing(true)
      .setContentIntent(pendingIntent)
      .build()
  }
}
