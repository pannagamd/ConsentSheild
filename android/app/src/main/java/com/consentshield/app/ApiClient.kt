package com.consentshield.app

import org.json.JSONException
import org.json.JSONObject
import java.io.BufferedReader
import java.io.DataOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.InputStreamReader
import java.net.ConnectException
import java.net.HttpURLConnection
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import java.util.UUID

/**
 * Sealed result returned by [ApiClient] calls instead of throwing exceptions.
 */
sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Failure(val message: String) : ApiResult<Nothing>()
}

/**
 * HTTP client using [HttpURLConnection] and [JSONObject] with zero third-party dependencies.
 * All network functions are blocking and must be called off the main thread.
 */
object ApiClient {
    private const val TIMEOUT_MS = 30_000
    private const val MOCK_DELAY_MS = 1_500L

    /**
     * When true, [cloak] and [register] return fixed sample responses after a 1.5 s delay
     * so the UI can be exercised before the backend is running.
     */
    @Volatile
    var mockMode: Boolean = false

    fun cloak(imageBytes: ByteArray, fileName: String): ApiResult<CloakResult> {
        if (mockMode) {
            Thread.sleep(MOCK_DELAY_MS)
            return ApiResult.Success(
                CloakResult(
                    original = Prediction(label = "golden retriever", confidence = 0.94),
                    cloaked = Prediction(label = "toaster", confidence = 0.78),
                    imageUrl = "/api/demo/cloaked.png",
                    hash = "0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
                )
            )
        }

        val boundary = "----ConsentShieldBoundary${UUID.randomUUID()}"
        val safeFileName = fileName.replace("\"", "_")
        var connection: HttpURLConnection? = null

        return try {
            val url = URL("${Config.BASE_URL.trimEnd('/')}/api/cloak")
            connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                doInput = true
                doOutput = true
                useCaches = false
                setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            }

            DataOutputStream(connection.outputStream).use { out ->
                out.writeBytes("--$boundary\r\n")
                out.writeBytes(
                    "Content-Disposition: form-data; name=\"image\"; filename=\"$safeFileName\"\r\n"
                )
                out.writeBytes("Content-Type: ${guessMimeType(safeFileName)}\r\n\r\n")
                out.write(imageBytes)
                out.writeBytes("\r\n--$boundary--\r\n")
                out.flush()
            }

            val code = connection.responseCode
            val body = readResponseBody(connection, code)
            if (code !in 200..299) {
                return ApiResult.Failure(formatHttpError(code, body))
            }

            ApiResult.Success(parseCloakResult(body))
        } catch (e: Exception) {
            ApiResult.Failure(mapExceptionToMessage(e))
        } finally {
            connection?.disconnect()
        }
    }

    fun register(hash: String): ApiResult<RegisterResult> {
        if (mockMode) {
            Thread.sleep(MOCK_DELAY_MS)
            return ApiResult.Success(
                RegisterResult(
                    txHash = "0x4b7a3f9c2e1d8056a4b3c2d1e0f9876543210fedcba9876543210abcdef12345",
                    owner = "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
                    timestamp = System.currentTimeMillis() / 1000L
                )
            )
        }

        var connection: HttpURLConnection? = null
        return try {
            val url = URL("${Config.BASE_URL.trimEnd('/')}/api/register")
            connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                doInput = true
                doOutput = true
                useCaches = false
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }

            val payload = JSONObject().put("hash", hash).toString().toByteArray(Charsets.UTF_8)
            connection.outputStream.use { out ->
                out.write(payload)
                out.flush()
            }

            val code = connection.responseCode
            val body = readResponseBody(connection, code)
            if (code !in 200..299) {
                return ApiResult.Failure(formatHttpError(code, body))
            }

            ApiResult.Success(parseRegisterResult(body))
        } catch (e: Exception) {
            ApiResult.Failure(mapExceptionToMessage(e))
        } finally {
            connection?.disconnect()
        }
    }

    /**
     * Resolves a relative or absolute image URL against [Config.BASE_URL].
     */
    fun resolveImageUrl(imageUrl: String): String {
        val trimmed = imageUrl.trim()
        if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true)
        ) {
            return trimmed
        }
        val base = Config.BASE_URL.trimEnd('/')
        val path = if (trimmed.startsWith("/")) trimmed else "/$trimmed"
        return "$base$path"
    }

    fun fetchImageBytes(imageUrl: String): ApiResult<ByteArray> {
        var connection: HttpURLConnection? = null
        return try {
            val url = URL(resolveImageUrl(imageUrl))
            connection = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = TIMEOUT_MS
                readTimeout = TIMEOUT_MS
                doInput = true
            }
            val code = connection.responseCode
            if (code !in 200..299) {
                val body = readResponseBody(connection, code)
                return ApiResult.Failure(formatHttpError(code, body))
            }
            val bytes = connection.inputStream.use { it.readBytes() }
            ApiResult.Success(bytes)
        } catch (e: Exception) {
            ApiResult.Failure(mapExceptionToMessage(e))
        } finally {
            connection?.disconnect()
        }
    }

    private fun parseCloakResult(jsonText: String): CloakResult {
        val root = JSONObject(jsonText)
        val orig = root.getJSONObject("original")
        val cloaked = root.getJSONObject("cloaked")
        return CloakResult(
            original = Prediction(
                label = orig.getString("label"),
                confidence = orig.getDouble("confidence")
            ),
            cloaked = Prediction(
                label = cloaked.getString("label"),
                confidence = cloaked.getDouble("confidence")
            ),
            imageUrl = root.getString("imageUrl"),
            hash = root.getString("hash")
        )
    }

    private fun parseRegisterResult(jsonText: String): RegisterResult {
        val root = JSONObject(jsonText)
        val rawTimestamp = root.opt("timestamp")
        val timestamp = when (rawTimestamp) {
            is Number -> rawTimestamp.toLong()
            is String -> rawTimestamp.toLongOrNull() ?: 0L
            else -> 0L
        }
        return RegisterResult(
            txHash = root.getString("txHash"),
            owner = root.getString("owner"),
            timestamp = timestamp
        )
    }

    private fun readResponseBody(connection: HttpURLConnection, code: Int): String {
        val stream: InputStream? = if (code in 200..299) {
            connection.inputStream
        } else {
            connection.errorStream
        }
        if (stream == null) return ""
        return BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
    }

    private fun formatHttpError(code: Int, body: String): String {
        val serverMsg = try {
            if (body.isNotBlank()) JSONObject(body).optString("error", "").ifBlank { null } else null
        } catch (_: JSONException) {
            null
        }
        return if (serverMsg != null) {
            "Server error ($code): $serverMsg"
        } else {
            "Server error ($code)"
        }
    }

    private fun mapExceptionToMessage(e: Exception): String {
        return when (e) {
            is SocketTimeoutException -> "Request timed out after 30 seconds. Please try again."
            is ConnectException, is UnknownHostException ->
                "Cannot reach server at ${Config.BASE_URL}. Check Wi-Fi and server status."
            is JSONException -> "Unexpected response format from server."
            is IOException -> "Network error: ${e.message ?: "connection failed"}"
            else -> e.message ?: "Unexpected error"
        }
    }

    private fun guessMimeType(fileName: String): String {
        return when {
            fileName.endsWith(".png", ignoreCase = true) -> "image/png"
            fileName.endsWith(".webp", ignoreCase = true) -> "image/webp"
            else -> "image/jpeg"
        }
    }
}
