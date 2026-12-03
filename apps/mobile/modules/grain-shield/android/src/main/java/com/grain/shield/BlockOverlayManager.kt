package com.grain.shield

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Renders the standardized 3-zone Pop-Zine BlockScreenItem directly over a
 * blocked foreground app using WindowManager TYPE_APPLICATION_OVERLAY.
 */
object BlockOverlayManager {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var overlayView: View? = null
  private var activeBlockedPackage: String? = null

  private val CREAM = Color.parseColor("#FAF7EE")
  private val IVORY = Color.parseColor("#FFFDF7")
  private val MUTED = Color.parseColor("#EAE4D3")
  private val INK = Color.parseColor("#1E152A")
  private val MUTED_TEXT = Color.parseColor("#5C5468")
  private val TANGERINE = Color.parseColor("#FF5C00")
  private val MARIGOLD = Color.parseColor("#F59E0B")
  private val ACID_SKY = Color.parseColor("#00C2FF")

  var onSafetyFloorTriggered: ((Long) -> Unit)? = null
  var onOpenGrainTriggered: ((String) -> Unit)? = null

  fun isShowing(): Boolean = overlayView != null

  fun showOverlay(context: Context, blockedPackage: String) {
    mainHandler.post {
      if (!Settings.canDrawOverlays(context)) return@post
      if (overlayView != null && activeBlockedPackage == blockedPackage) {
        return@post
      }
      dismissOverlayInternal(context)

      val appCtx = context.applicationContext
      val wm = appCtx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
      val payload = ShieldStateStore.getBlockScreenPayload(appCtx)
      val floorUsedToday = ShieldStateStore.isFloorUsedToday(appCtx)

      val view = buildPopZineOverlayView(appCtx, payload, blockedPackage, floorUsedToday)
      val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
      } else {
        @Suppress("DEPRECATION")
        WindowManager.LayoutParams.TYPE_PHONE
      }

      val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        layoutType,
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
          WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
        PixelFormat.TRANSLUCENT
      ).apply {
        gravity = Gravity.CENTER
      }

      try {
        wm.addView(view, params)
        overlayView = view
        activeBlockedPackage = blockedPackage
      } catch (_: Exception) {
        overlayView = null
        activeBlockedPackage = null
      }
    }
  }

  fun dismissOverlay(context: Context) {
    mainHandler.post {
      dismissOverlayInternal(context.applicationContext)
    }
  }

  private fun dismissOverlayInternal(context: Context) {
    val current = overlayView ?: return
    val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    try {
      wm.removeViewImmediate(current)
    } catch (_: Exception) {
      // View may already be detached
    } finally {
      overlayView = null
      activeBlockedPackage = null
    }
  }

  private fun buildPopZineOverlayView(
    context: Context,
    payload: BlockScreenPayload,
    blockedPackage: String,
    floorUsedToday: Boolean
  ): View {
    val dp = { v: Float ->
      TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        v,
        context.resources.displayMetrics
      ).toInt()
    }

    val root = FrameLayout(context).apply {
      setBackgroundColor(CREAM)
      setPadding(dp(20f), dp(40f), dp(20f), dp(32f))
      isClickable = true
      isFocusable = true
    }

    val column = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.WRAP_CONTENT,
        Gravity.CENTER
      )
    }

    // Header Wordmark + Blocked App Chip
    val brandRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    val brandPill = TextView(context).apply {
      text = "GRAIN"
      setTextColor(INK)
      textSize = 18f
      typeface = Typeface.create(Typeface.DEFAULT_BOLD, Typeface.BOLD)
      letterSpacing = 0.08f
      setPadding(dp(14f), dp(4f), dp(14f), dp(4f))
      background = makeBorderedBox(IVORY, INK, dp(2f), dp(999f))
    }
    brandRow.addView(brandPill)

    val appLabel = resolveReadableAppLabel(context, blockedPackage)
    if (appLabel.isNotBlank()) {
      val appChip = TextView(context).apply {
        text = appLabel.uppercase()
        setTextColor(INK)
        textSize = 11f
        typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
        background = makeBorderedBox(IVORY, INK, dp(2f), dp(999f))
      }
      brandRow.addView(appChip, LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply { leftMargin = dp(8f) })
    }

    column.addView(brandRow, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(18f) })

    // Crisp 180ms Pop-Zine entrance snap
    column.translationY = dp(14f).toFloat()
    column.alpha = 0.85f
    column.animate()
      .translationY(0f)
      .alpha(1f)
      .setDuration(180L)
      .setInterpolator(DecelerateInterpolator())
      .start()

    // Zone 1: #F59E0B Meme Card with 2.5dp #1E152A border + hard offset shadow
    val mediaShadowWrapper = FrameLayout(context)
    val mediaShadow = View(context).apply {
      background = makeSolidBox(INK, dp(16f))
    }
    mediaShadowWrapper.addView(mediaShadow, FrameLayout.LayoutParams(
      dp(280f),
      dp(240f)
    ).apply {
      leftMargin = dp(4f)
      topMargin = dp(4f)
    })

    val mediaCard = FrameLayout(context).apply {
      background = makeBorderedBox(MARIGOLD, INK, dp(2.5f), dp(16f))
      setPadding(dp(10f), dp(10f), dp(10f), dp(10f))
    }

    val memeImageFrame = FrameLayout(context).apply {
      background = makeBorderedBox(IVORY, INK, dp(2.5f), dp(10f))
      setPadding(dp(2f), dp(2f), dp(2f), dp(2f))
      clipToOutline = true
    }

    val memeImage = ImageView(context).apply {
      scaleType = ImageView.ScaleType.CENTER_CROP
      val bmp = loadBundledMemeBitmap(context, payload.mediaKey)
      if (bmp != null) {
        setImageBitmap(bmp)
      } else {
        setBackgroundColor(CREAM)
      }
    }
    memeImageFrame.addView(memeImage, FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      FrameLayout.LayoutParams.MATCH_PARENT
    ))
    mediaCard.addView(memeImageFrame, FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      FrameLayout.LayoutParams.MATCH_PARENT
    ))

    // Tilted corner sticker (ROAST / SUPPORTIVE / NOTE)
    val stickerColor = when (payload.sticker.uppercase()) {
      "SUPPORTIVE" -> ACID_SKY
      "NOTE" -> MARIGOLD
      else -> TANGERINE
    }
    val stickerTextColor = if (payload.sticker.uppercase() == "ROAST") Color.WHITE else INK
    val stickerBadge = TextView(context).apply {
      text = payload.sticker.uppercase()
      setTextColor(stickerTextColor)
      textSize = 11f
      typeface = Typeface.DEFAULT_BOLD
      setPadding(dp(10f), dp(4f), dp(10f), dp(4f))
      background = makeBorderedBox(stickerColor, INK, dp(2f), dp(999f))
      rotation = 7f
    }
    mediaCard.addView(stickerBadge, FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.WRAP_CONTENT,
      FrameLayout.LayoutParams.WRAP_CONTENT,
      Gravity.TOP or Gravity.END
    ).apply {
      topMargin = dp(6f)
      rightMargin = dp(6f)
    })

    mediaShadowWrapper.addView(mediaCard, FrameLayout.LayoutParams(dp(280f), dp(240f)))
    column.addView(mediaShadowWrapper, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(20f) })

    // Zone 2: Centered bold quote + attribution
    val quoteView = TextView(context).apply {
      text = payload.message
      setTextColor(INK)
      textSize = 21f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setPadding(dp(12f), 0, dp(12f), 0)
    }
    column.addView(quoteView, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(8f) })

    val attributionView = TextView(context).apply {
      text = payload.attribution
      setTextColor(MUTED_TEXT)
      textSize = 14f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    }
    column.addView(attributionView, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(26f) })

    // Zone 3: Bottom 2 Stacked Buttons
    // Secondary Button: 5-Minute Safety Floor (or USED TODAY)
    val floorBtn = makeHardShadowButton(
      context = context,
      label = if (floorUsedToday) "5-MINUTE SAFETY FLOOR • USED TODAY" else "5-Minute Safety Floor",
      bgColor = if (floorUsedToday) MUTED else IVORY,
      textColor = if (floorUsedToday) MUTED_TEXT else INK,
      dp = dp
    ) {
      if (!floorUsedToday) {
        val expiresAt = ShieldStateStore.activateLocalSafetyFloor(context)
        onSafetyFloorTriggered?.invoke(expiresAt)
        dismissOverlayInternal(context)
      }
    }
    floorBtn.isEnabled = !floorUsedToday
    column.addView(floorBtn, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ).apply { bottomMargin = dp(12f) })

    // Primary Button: #FF5C00 Open Grain
    val openGrainBtn = makeHardShadowButton(
      context = context,
      label = "Open Grain",
      bgColor = TANGERINE,
      textColor = Color.WHITE,
      dp = dp
    ) {
      val targetRoute = if (payload.isInGroup) "grain://group-clock" else "grain://personal"
      onOpenGrainTriggered?.invoke(targetRoute)
      dismissOverlayInternal(context)
      val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse(targetRoute)).apply {
        setPackage("com.grain.app")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      }
      try {
        context.startActivity(launchIntent)
      } catch (_: Exception) {
        val fallback = context.packageManager.getLaunchIntentForPackage("com.grain.app")?.apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        if (fallback != null) context.startActivity(fallback)
      }
    }
    column.addView(openGrainBtn, LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.MATCH_PARENT,
      LinearLayout.LayoutParams.WRAP_CONTENT
    ))

    root.addView(column)
    return root
  }

  private fun makeHardShadowButton(
    context: Context,
    label: String,
    bgColor: Int,
    textColor: Int,
    dp: (Float) -> Int,
    onClick: () -> Unit
  ): View {
    val wrapper = FrameLayout(context)
    val shadow = View(context).apply {
      background = makeSolidBox(INK, dp(14f))
    }
    wrapper.addView(shadow, FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      dp(52f)
    ).apply {
      leftMargin = dp(3f)
      topMargin = dp(3f)
    })

    val button = TextView(context).apply {
      text = label
      setTextColor(textColor)
      textSize = 16f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      background = makeBorderedBox(bgColor, INK, dp(2.5f), dp(14f))
      setOnTouchListener { v, event ->
        if (!v.isEnabled) return@setOnTouchListener false
        when (event.actionMasked) {
          MotionEvent.ACTION_DOWN -> {
            v.animate().translationX(dp(3f).toFloat()).translationY(dp(3f).toFloat()).setDuration(60L).start()
          }
          MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
            v.animate().translationX(0f).translationY(0f).setDuration(90L).start()
          }
        }
        false
      }
      setOnClickListener { onClick() }
    }
    wrapper.addView(button, FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      dp(52f)
    ).apply {
      rightMargin = dp(3f)
      bottomMargin = dp(3f)
    })
    return wrapper
  }

  private fun resolveReadableAppLabel(context: Context, packageName: String): String {
    if (packageName.isBlank()) return ""
    return try {
      val info = context.packageManager.getApplicationInfo(packageName, 0)
      context.packageManager.getApplicationLabel(info).toString()
    } catch (_: Exception) {
      packageName.substringAfterLast('.')
    }
  }

  private fun makeBorderedBox(bgColor: Int, strokeColor: Int, strokePx: Int, radiusPx: Int): GradientDrawable =
    GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      setColor(bgColor)
      setStroke(strokePx, strokeColor)
      cornerRadius = radiusPx.toFloat()
    }

  private fun makeSolidBox(color: Int, radiusPx: Int): GradientDrawable =
    GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      setColor(color)
      cornerRadius = radiusPx.toFloat()
    }

  private fun loadBundledMemeBitmap(context: Context, mediaKey: String): Bitmap? {
    // 1. Try APK assets/memes/<mediaKey>.webp
    try {
      context.assets.open("memes/$mediaKey.webp").use { stream ->
        return BitmapFactory.decodeStream(stream)
      }
    } catch (_: Exception) {
      // Fallback to drawable resource if pre-bundled
    }

    // 2. Try drawable resource named grain_meme_<key> or <key>
    val sanitized = mediaKey.replace('-', '_')
    val resId = context.resources.getIdentifier(sanitized, "drawable", context.packageName)
    if (resId != 0) {
      return BitmapFactory.decodeResource(context.resources, resId)
    }
    return null
  }
}
