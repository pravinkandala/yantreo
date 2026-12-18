package io.github.pravinkandala.yantreo

import java.net.URI
import javax.net.ssl.HttpsURLConnection
import org.json.JSONArray

data class HomeAction(val id: String, val label: String)

/** Blocking operations. Dispatch from a worker thread or Dispatchers.IO. */
class Yantreo(origin: String, private val token: String) {
    private val base = URI(origin)

    init {
        require(base.scheme == "https" && !base.host.isNullOrEmpty() &&
            base.userInfo == null && base.query == null && base.fragment == null &&
            base.rawPath in listOf("", "/"))
        require(token.matches(Regex("[a-f0-9]{64}")))
    }

    fun catalog(): List<HomeAction> {
        val items = JSONArray(send("GET", ""))
        return List(items.length()) { index ->
            val item = items.getJSONObject(index)
            HomeAction(item.getString("id"), item.getString("label"))
        }
    }

    fun run(id: String) {
        require(id.matches(Regex("[a-z][a-z0-9_.-]{0,63}")))
        send("POST", "/" + id)
    }

    private fun send(method: String, suffix: String): String {
        val url = base.resolve("/v1/actions" + suffix).toURL()
        val connection = url.openConnection() as HttpsURLConnection
        return try {
            connection.apply {
                requestMethod = method
                connectTimeout = 5000
                readTimeout = 10000
                instanceFollowRedirects = false
                useCaches = false
                setRequestProperty("Authorization", "Bearer " + token)
            }
            check(connection.responseCode == 200) { "Yantreo request failed" }
            connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }
}
