package com.breakingnewswala.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class WeatherSnapshot(
    val city: String,
    val temperatureC: Int?,
    val conditionHi: String
)

object WeatherService {
    private val cityCoordinates = mapOf(
        "भोपाल" to (23.2599 to 77.4126),
        "इंदौर" to (22.7196 to 75.8577),
        "जबलपुर" to (23.1815 to 79.9864),
        "ग्वालियर" to (26.2183 to 78.1828),
        "उज्जैन" to (23.1765 to 75.7885),
        "नई दिल्ली" to (28.6139 to 77.2090),
        "लखनऊ" to (26.8467 to 80.9462),
        "जयपुर" to (26.9124 to 75.7873),
        "पटना" to (25.5941 to 85.1376),
        "मुंबई" to (19.0760 to 72.8777),
        "रायपुर" to (21.2514 to 81.6296)
    )

    suspend fun fetchWeather(district: String): WeatherSnapshot = withContext(Dispatchers.IO) {
        val city = if (district == "सभी जिले" || district.isBlank()) "भोपाल" else district
        val (lat, lon) = cityCoordinates[city] ?: (23.2599 to 77.4126)

        try {
            val url = URL("https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current_weather=true")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 4000
                readTimeout = 4000
            }
            if (conn.responseCode == 200) {
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val current = JSONObject(body).optJSONObject("current_weather")
                if (current != null) {
                    val temp = current.optDouble("temperature", Double.NaN)
                    val code = current.optInt("weathercode", 0)
                    return@withContext WeatherSnapshot(
                        city = city,
                        temperatureC = if (temp.isNaN()) null else temp.toInt(),
                        conditionHi = mapWeatherCodeToHindi(code)
                    )
                }
            }
        } catch (_: Exception) {
            // Fall back to default weather snapshot when offline
        }

        WeatherSnapshot(city = city, temperatureC = 26, conditionHi = "साफ़ मौसम")
    }

    private fun mapWeatherCodeToHindi(code: Int): String = when (code) {
        0 -> "साफ़ आसमान"
        1, 2, 3 -> "हल्के बादल"
        45, 48 -> "कोहरा"
        51, 53, 55, 61, 63, 65 -> "बारिश"
        80, 81, 82 -> "तेज़ बौछारें"
        95, 96, 99 -> "गरज-चमक"
        else -> "सामान्य मौसम"
    }
}
