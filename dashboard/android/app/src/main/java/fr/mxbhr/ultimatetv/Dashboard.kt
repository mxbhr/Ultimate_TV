package fr.mxbhr.ultimatetv

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.net.HttpURLConnection
import java.net.URL

/** Builds the WebView shared by the app and the screensaver. */
object Dashboard {
    const val URL = "https://appassets.androidplatform.net/assets/index.html"
    private val IMAGE_EXTENSIONS = setOf("jpg", "jpeg", "png", "webp")

    /** Settings pushed by scripts/dashboard.sh: <external files>/config.json */
    fun configFile(context: Context): File? =
        context.getExternalFilesDir(null)?.let { File(it, "config.json") }

    /** Photos pushed by scripts/dashboard.sh: <external files>/photos/ */
    fun photosDir(context: Context): File? = context.getExternalFilesDir("photos")

    fun photoNames(context: Context): List<String> =
        photosDir(context)?.listFiles()
            ?.filter { it.isFile && it.extension.lowercase() in IMAGE_EXTENSIONS }
            ?.map { it.name }
            ?.sorted()
            ?: emptyList()

    @SuppressLint("SetJavaScriptEnabled")
    fun createWebView(context: Context): WebView {
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .addPathHandler("/photos/", PhotoHandler(photosDir(context)))
            .build()

        val webView = WebView(context)
        webView.setBackgroundColor(Color.BLACK)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.isFocusable = true
        webView.isFocusableInTouchMode = true
        webView.addJavascriptInterface(Bridge(context, webView), "UltimateTV")
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)
        }
        return webView
    }
}

/** Serves pictures from the photos folder at https://appassets.androidplatform.net/photos/ */
class PhotoHandler(private val dir: File?) : WebViewAssetLoader.PathHandler {
    override fun handle(path: String): WebResourceResponse? {
        if (dir == null) return null
        val file = File(dir, path)
        val inside = file.canonicalPath.startsWith(dir.canonicalPath + File.separator)
        if (!inside || !file.isFile) return null
        val type = when (file.extension.lowercase()) {
            "png" -> "image/png"
            "webp" -> "image/webp"
            else -> "image/jpeg"
        }
        return WebResourceResponse(type, null, FileInputStream(file))
    }
}

/** Exposed to JavaScript as window.UltimateTV */
class Bridge(private val context: Context, private val webView: WebView) {

    @JavascriptInterface
    fun config(): String {
        val file = Dashboard.configFile(context) ?: return ""
        return if (file.isFile) file.readText() else ""
    }

    @JavascriptInterface
    fun photos(): String = JSONArray(Dashboard.photoNames(context)).toString()

    /** HTTP GET without CORS limits. The result comes back through window.__nativeHttpDone. */
    @JavascriptInterface
    fun fetch(id: Int, url: String, auth: String) {
        Thread {
            var status = 0
            var body: String
            try {
                val conn = URL(url).openConnection() as HttpURLConnection
                conn.connectTimeout = 10000
                conn.readTimeout = 15000
                conn.instanceFollowRedirects = true
                conn.setRequestProperty("User-Agent", "UltimateTV/1.0")
                conn.setRequestProperty("Accept", "application/json, text/calendar, */*")
                if (auth.isNotEmpty()) conn.setRequestProperty("Authorization", auth)
                status = conn.responseCode
                val stream = if (status in 200..299) conn.inputStream else conn.errorStream
                body = stream?.bufferedReader()?.use { it.readText() } ?: ""
                conn.disconnect()
            } catch (e: Exception) {
                body = e.toString()
            }
            val js = "window.__nativeHttpDone($id,$status,${JSONObject.quote(body)})"
            webView.post { webView.evaluateJavascript(js, null) }
        }.start()
    }
}
