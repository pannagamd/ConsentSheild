package com.consentshield.app

/**
 * Top model prediction for an image, with confidence in [0.0, 1.0].
 */
data class Prediction(
    val label: String,
    val confidence: Double
)

/**
 * Response from POST /api/cloak.
 */
data class CloakResult(
    val original: Prediction,
    val cloaked: Prediction,
    val imageUrl: String,
    val hash: String
)

/**
 * Response from POST /api/register.
 */
data class RegisterResult(
    val txHash: String,
    val owner: String,
    val timestamp: Long
)
