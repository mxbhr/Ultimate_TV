package fr.mxbhr.ultimatetv

import android.service.dreams.DreamService
import android.webkit.WebView

/** Screensaver: shows the dashboard when the TV sits idle. Any key wakes the TV up. */
class DashboardDream : DreamService() {

    private var webView: WebView? = null

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = true

        val view = Dashboard.createWebView(this)
        setContentView(view)
        view.loadUrl(Dashboard.URL + "?mode=screensaver")
        webView = view
    }

    override fun onDetachedFromWindow() {
        webView?.destroy()
        webView = null
        super.onDetachedFromWindow()
    }
}
