package com.consentshield.app

import android.net.Uri
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.mapSaver

/**
 * Identifies which network step failed so Retry can re-run that exact operation.
 */
enum class FailedStep {
    CLOAK,
    REGISTER
}

/**
 * ViewModel-free UI state for the single-screen ConsentShield flow.
 */
sealed interface UiState {
    data object Idle : UiState
    data class Picked(val uri: Uri, val fileName: String) : UiState
    data class Loading(val uri: Uri, val fileName: String) : UiState
    data class Result(val uri: Uri, val fileName: String, val cloakResult: CloakResult) : UiState
    data class Registering(val uri: Uri, val fileName: String, val cloakResult: CloakResult) : UiState
    data class Registered(
        val uri: Uri,
        val fileName: String,
        val cloakResult: CloakResult,
        val registerResult: RegisterResult
    ) : UiState

    data class Error(
        val message: String,
        val failedStep: FailedStep? = null,
        val uri: Uri? = null,
        val fileName: String? = null,
        val cloakResult: CloakResult? = null
    ) : UiState
}

/**
 * Preserves [UiState] across configuration changes (e.g. screen rotation) without a ViewModel.
 */
val UiStateSaver: Saver<UiState, Any> = mapSaver(
    save = { state ->
        buildMap {
            when (state) {
                is UiState.Idle -> put("type", "Idle")
                is UiState.Picked -> {
                    put("type", "Picked")
                    put("uri", state.uri.toString())
                    put("fileName", state.fileName)
                }
                is UiState.Loading -> {
                    put("type", "Loading")
                    put("uri", state.uri.toString())
                    put("fileName", state.fileName)
                }
                is UiState.Result -> {
                    put("type", "Result")
                    put("uri", state.uri.toString())
                    put("fileName", state.fileName)
                    putCloakResult(state.cloakResult)
                }
                is UiState.Registering -> {
                    put("type", "Registering")
                    put("uri", state.uri.toString())
                    put("fileName", state.fileName)
                    putCloakResult(state.cloakResult)
                }
                is UiState.Registered -> {
                    put("type", "Registered")
                    put("uri", state.uri.toString())
                    put("fileName", state.fileName)
                    putCloakResult(state.cloakResult)
                    put("txHash", state.registerResult.txHash)
                    put("owner", state.registerResult.owner)
                    put("timestamp", state.registerResult.timestamp)
                }
                is UiState.Error -> {
                    put("type", "Error")
                    put("message", state.message)
                    state.failedStep?.let { put("failedStep", it.name) }
                    state.uri?.let { put("uri", it.toString()) }
                    state.fileName?.let { put("fileName", it) }
                    state.cloakResult?.let { putCloakResult(it) }
                }
            }
        }
    },
    restore = { map ->
        val type = map["type"] as? String ?: return@mapSaver UiState.Idle
        val uri = (map["uri"] as? String)?.let(Uri::parse)
        val fileName = map["fileName"] as? String
        when (type) {
            "Picked" -> if (uri != null && fileName != null) UiState.Picked(uri, fileName) else UiState.Idle
            "Loading" -> if (uri != null && fileName != null) UiState.Loading(uri, fileName) else UiState.Idle
            "Result" -> {
                val cloak = map.readCloakResult()
                if (uri != null && fileName != null && cloak != null) {
                    UiState.Result(uri, fileName, cloak)
                } else {
                    UiState.Idle
                }
            }
            "Registering" -> {
                val cloak = map.readCloakResult()
                if (uri != null && fileName != null && cloak != null) {
                    UiState.Registering(uri, fileName, cloak)
                } else {
                    UiState.Idle
                }
            }
            "Registered" -> {
                val cloak = map.readCloakResult()
                val txHash = map["txHash"] as? String
                val owner = map["owner"] as? String
                val timestamp = map["timestamp"] as? Long
                if (uri != null && fileName != null && cloak != null &&
                    txHash != null && owner != null && timestamp != null
                ) {
                    UiState.Registered(uri, fileName, cloak, RegisterResult(txHash, owner, timestamp))
                } else {
                    UiState.Idle
                }
            }
            "Error" -> UiState.Error(
                message = map["message"] as? String ?: "Unexpected error",
                failedStep = (map["failedStep"] as? String)?.let { FailedStep.valueOf(it) },
                uri = uri,
                fileName = fileName,
                cloakResult = map.readCloakResult()
            )
            else -> UiState.Idle
        }
    }
)

private fun MutableMap<String, Any?>.putCloakResult(cloak: CloakResult) {
    put("origLabel", cloak.original.label)
    put("origConf", cloak.original.confidence)
    put("cloakLabel", cloak.cloaked.label)
    put("cloakConf", cloak.cloaked.confidence)
    put("imageUrl", cloak.imageUrl)
    put("hash", cloak.hash)
}

private fun Map<String, Any?>.readCloakResult(): CloakResult? {
    val origLabel = this["origLabel"] as? String ?: return null
    val origConf = this["origConf"] as? Double ?: return null
    val cloakLabel = this["cloakLabel"] as? String ?: return null
    val cloakConf = this["cloakConf"] as? Double ?: return null
    val imageUrl = this["imageUrl"] as? String ?: return null
    val hash = this["hash"] as? String ?: return null
    return CloakResult(
        original = Prediction(origLabel, origConf),
        cloaked = Prediction(cloakLabel, cloakConf),
        imageUrl = imageUrl,
        hash = hash
    )
}
