package com.breakingnewswala.ai

import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

private const val TAG = "BnwAiService"
private const val PRIMARY_MODEL = "gemini-4-hydrogen"
private const val FALLBACK_MODEL = "gemini-3.5-flash-lite"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

@Serializable
data class AiArticleSummary(
    val headline: String = "",
    val bulletPoints: List<String> = emptyList(),
    val readTimeSeconds: Int = 30
)

@Serializable
data class AiReporterDraft(
    val polishedHeadline: String = "",
    val leadSummary: String = "",
    val bodyText: String = "",
    val suggestedCategory: String = "राष्ट्रीय",
    val editorialTip: String = ""
)

@Serializable
data class AiFactCheckReport(
    val scoreOutOf100: Int = 80,
    val verdict: String = "समीक्षा योग्य",
    val verifiedSignals: List<String> = emptyList(),
    val cautionFlags: List<String> = emptyList(),
    val editorNoteHi: String = ""
)

class BnwAiService {

    private val json = Json { ignoreUnknownKeys = true }

    private val summarySchema = Schema.obj(
        mapOf(
            "headline" to Schema.string("Short crisp Hindi headline"),
            "bulletPoints" to Schema.array(
                Schema.string("Key takeaway bullet in Hindi")
            ),
            "readTimeSeconds" to Schema.integer("Estimated read time in seconds")
        )
    )

    private val draftSchema = Schema.obj(
        mapOf(
            "polishedHeadline" to Schema.string("Crisp journalistic Hindi headline"),
            "leadSummary" to Schema.string("Two-line Hindi news summary"),
            "bodyText" to Schema.string("Well-structured neutral Hindi news report"),
            "suggestedCategory" to Schema.string("One of राष्ट्रीय, राजनीति, विकास, रोजगार, अपराध, खेल, तकनीक, स्थानीय"),
            "editorialTip" to Schema.string("Short 10-point compliance suggestion in Hindi")
        )
    )

    private val factCheckSchema = Schema.obj(
        mapOf(
            "scoreOutOf100" to Schema.integer("Editorial quality & verification readiness score 0-100"),
            "verdict" to Schema.string("Short verdict in Hindi"),
            "verifiedSignals" to Schema.array(
                Schema.string("Positive journalistic signal in Hindi")
            ),
            "cautionFlags" to Schema.array(
                Schema.string("Potential risk or missing fact in Hindi")
            ),
            "editorNoteHi" to Schema.string("Concise editor remark in Hindi")
        )
    )

    private fun buildJsonModel(
        modelName: String,
        level: ThinkingLevel,
        schema: Schema
    ): GenerativeModel = Firebase.ai.generativeModel(
        modelName = modelName,
        generationConfig = generationConfig {
            responseMimeType = "application/json"
            responseSchema = schema
            maxOutputTokens = 4096
            thinkingConfig = thinkingConfig {
                thinkingLevel = level
            }
        }
    )

    private val primarySummaryModel by lazy {
        buildJsonModel(PRIMARY_MODEL, ThinkingLevel.LOW, summarySchema)
    }
    private val fallbackSummaryModel by lazy {
        buildJsonModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL, summarySchema)
    }

    private val primaryDraftModel by lazy {
        buildJsonModel(PRIMARY_MODEL, ThinkingLevel.LOW, draftSchema)
    }
    private val fallbackDraftModel by lazy {
        buildJsonModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL, draftSchema)
    }

    private val primaryFactCheckModel by lazy {
        buildJsonModel(PRIMARY_MODEL, ThinkingLevel.LOW, factCheckSchema)
    }
    private val fallbackFactCheckModel by lazy {
        buildJsonModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL, factCheckSchema)
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun streamJsonWithFallback(
        primary: GenerativeModel,
        fallback: GenerativeModel,
        prompt: String
    ): String {
        suspend fun collectStream(model: GenerativeModel): String {
            val buffer = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    buffer.append(delta)
                }
            }
            return buffer.toString()
        }

        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { collectStream(primary) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model hit transient error; falling back", e)
        }

        return withTimeout(FALLBACK_TIMEOUT_MS) { collectStream(fallback) }
    }

    suspend fun generateReaderSummary(
        title: String,
        content: String,
        district: String
    ): Result<AiArticleSummary> = try {
        val prompt = """
            आप 'ब्रेकिंग न्यूज़ वाला' (Breaking News Wala) के वरिष्ठ हिंदी समाचार संपादक हैं।
            नीचे दिए गए समाचार का सटीक, निष्पक्ष और तेज़ 3-पॉइंट हिंदी सारांश तैयार करें।
            किसी भी ऐसी बात को न जोड़ें जो मूल लेख में नहीं है।

            जिला/क्षेत्र: $district
            शीर्षक: $title
            समाचार:
            $content
        """.trimIndent()

        val rawText = streamJsonWithFallback(primarySummaryModel, fallbackSummaryModel, prompt)
        if (rawText.isBlank()) {
            return Result.failure(IllegalStateException("AI से उत्तर प्राप्त नहीं हुआ।"))
        }
        Result.success(json.decodeFromString<AiArticleSummary>(rawText))
    } catch (e: TimeoutCancellationException) {
        Log.e(TAG, "Reader summary timed out", e)
        Result.failure(IllegalStateException("AI सारांश तैयार करने में समय सीमा समाप्त हो गई। कृपया पुनः प्रयास करें।"))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.e(TAG, "Reader summary failed", e)
        Result.failure(e)
    }

    suspend fun assistReporter(
        roughNotes: String,
        district: String
    ): Result<AiReporterDraft> = try {
        val prompt = """
            आप एक अनुभवी हिंदी न्यूज़ डेस्क असिस्टेंट हैं।
            फील्ड रिपोर्टर के कच्चे नोट्स को मानक पत्रकारिता शैली (स्पष्ट देवनागरी हिंदी, निष्पक्ष भाषा, बिना सनसनीखेज दावे) में ढालें।

            जिला: $district
            रिपोर्टर के नोट्स:
            $roughNotes
        """.trimIndent()

        val rawText = streamJsonWithFallback(primaryDraftModel, fallbackDraftModel, prompt)
        if (rawText.isBlank()) {
            return Result.failure(IllegalStateException("AI ड्राफ्ट तैयार नहीं हो सका।"))
        }
        Result.success(json.decodeFromString<AiReporterDraft>(rawText))
    } catch (e: TimeoutCancellationException) {
        Log.e(TAG, "Reporter draft timed out", e)
        Result.failure(IllegalStateException("AI ड्राफ्ट बनाने में समय सीमा समाप्त हो गई। कृपया पुनः प्रयास करें।"))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.e(TAG, "Reporter draft failed", e)
        Result.failure(e)
    }

    suspend fun evaluateEditorialFactCheck(
        title: String,
        content: String,
        district: String
    ): Result<AiFactCheckReport> = try {
        val prompt = """
            आप 10-पॉइंट न्यूज़ रूम फैक्ट-चेक ऑडिटर हैं।
            इस समाचार सबमिशन की जांच करें कि क्या इसमें स्थान, संदर्भ, तटस्थ भाषा और तथ्यात्मक स्पष्टता पर्याप्त है।
            यदि कोई संदिग्ध दावा या अधूरा संदर्भ हो तो cautionFlags में बताएं।

            जिला: $district
            शीर्षक: $title
            विवरण:
            $content
        """.trimIndent()

        val rawText = streamJsonWithFallback(primaryFactCheckModel, fallbackFactCheckModel, prompt)
        if (rawText.isBlank()) {
            return Result.failure(IllegalStateException("फैक्ट-चेक रिपोर्ट तैयार नहीं हो सकी।"))
        }
        Result.success(json.decodeFromString<AiFactCheckReport>(rawText))
    } catch (e: TimeoutCancellationException) {
        Log.e(TAG, "Fact-check timed out", e)
        Result.failure(IllegalStateException("फैक्ट-चेक में समय सीमा समाप्त हो गई। कृपया पुनः प्रयास करें।"))
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Log.e(TAG, "Fact-check failed", e)
        Result.failure(e)
    }
}
