package com.grain.shield

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * Responds to screen ON/OFF/USER_PRESENT events to pause/resume the 500ms
 * UsageStats loop immediately when the screen turns off, and restarts the
 * foreground monitor after device boot if blocked packages exist.
 */
class ScreenStateReceiver(
  private val onScreenInteractiveChanged: ((Boolean) -> Unit)? = null
) : BroadcastReceiver() {

  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_SCREEN_OFF -> {
        onScreenInteractiveChanged?.invoke(false)
      }
      Intent.ACTION_SCREEN_ON,
      Intent.ACTION_USER_PRESENT -> {
        onScreenInteractiveChanged?.invoke(true)
      }
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED -> {
        if (ShieldStateStore.getBlockedPackages(context).isNotEmpty()) {
          val serviceIntent = Intent(context, UsageMonitorService::class.java)
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent)
          } else {
            context.startService(serviceIntent)
          }
        }
      }
    }
  }
}
