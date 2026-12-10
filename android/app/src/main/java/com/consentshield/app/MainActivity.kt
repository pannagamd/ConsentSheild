package com.consentshield.app

import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val BrandPrimary = Color(0xFF1E3A5F)
private val BrandAccent = Color(0xFF1F7A5C)
private val NeutralBackground = Color(0xFFF7F8FA)
private val NeutralSurface = Color(0xFFFFFFFF)
private val NeutralText = Color(0xFF111827)
private val NeutralMuted = Color(0xFF6B7280)
private val NeutralBorder = Color(0xFFE5E7EB)
private val NeutralTrack = Color(0xFFE5E7EB)
private val ErrorColor = Color(0xFFB91C1C)

private val ConsentShieldColors = lightColorScheme(
    primary = BrandPrimary,
    onPrimary = Color.White,
    secondary = BrandAccent,
    onSecondary = Color.White,
    background = NeutralBackground,
    onBackground = NeutralText,
    surface = NeutralSurface,
    onSurface = NeutralText,
    error = ErrorColor,
    onError = Color.White,
    outline = NeutralBorder
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = ConsentShieldColors) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    ConsentShieldApp()
                }
            }
        }
    }
}

@Composable
private fun ConsentShieldApp() {
    val context = LocalContext.current
    val mainHandler = remember { Handler(Looper.getMainLooper()) }
    var uiState by rememberSaveable(stateSaver = UiStateSaver) {
        mutableStateOf<UiState>(UiState.Idle)
    }
    var previewBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var cloakedBitmap by remember { mutableStateOf<Bitmap?>(null) }

    val activeUri: Uri? = when (val s = uiState) {
        is UiState.Picked -> s.uri
        is UiState.Loading -> s.uri
        is UiState.Result -> s.uri
        is UiState.Registering -> s.uri
        is UiState.Registered -> s.uri
        else -> null
    }

    val activeImageUrl: String? = when (val s = uiState) {
        is UiState.Result -> s.cloakResult.imageUrl
        is UiState.Registering -> s.cloakResult.imageUrl
        is UiState.Registered -> s.cloakResult.imageUrl
        else -> null
    }

    LaunchedEffect(activeUri) {
        if (activeUri == null) {
            previewBitmap = null
        } else {
            Thread {
                val decoded = ImageUtils.decodeSampledBitmap(context, activeUri)
                mainHandler.post {
                    previewBitmap = decoded
                }
            }.start()
        }
    }

    LaunchedEffect(activeImageUrl) {
        if (activeImageUrl == null) {
            cloakedBitmap = null
        } else if (ApiClient.mockMode) {
            // In mock mode there is no remote server; reuse the local preview as the cloaked visual.
            cloakedBitmap = previewBitmap
        } else {
            Thread {
                val downloaded = when (val res = ApiClient.fetchImageBytes(activeImageUrl)) {
                    is ApiResult.Success -> ImageUtils.decodeSampledBitmap(res.data)
                    is ApiResult.Failure -> null
                }
                mainHandler.post {
                    cloakedBitmap = downloaded
                }
            }.start()
        }
    }

    val photoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            val fileName = ImageUtils.queryFileName(context, uri)
            uiState = UiState.Picked(uri = uri, fileName = fileName)
        }
    }

    fun launchPicker() {
        photoPicker.launch(
            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
        )
    }

    fun uploadForCloak(uri: Uri, fileName: String) {
        uiState = UiState.Loading(uri = uri, fileName = fileName)
        Thread {
            val bytes = ImageUtils.readBytesFromUri(context, uri)
            if (bytes == null) {
                mainHandler.post {
                    uiState = UiState.Error(
                        message = "Could not read the selected photo.",
                        failedStep = FailedStep.CLOAK,
                        uri = uri,
                        fileName = fileName
                    )
                }
                return@Thread
            }
            val result = ApiClient.cloak(bytes, fileName)
            mainHandler.post {
                uiState = when (result) {
                    is ApiResult.Success -> UiState.Result(
                        uri = uri,
                        fileName = fileName,
                        cloakResult = result.data
                    )
                    is ApiResult.Failure -> UiState.Error(
                        message = result.message,
                        failedStep = FailedStep.CLOAK,
                        uri = uri,
                        fileName = fileName
                    )
                }
            }
        }.start()
    }

    fun registerConsent(uri: Uri, fileName: String, cloakResult: CloakResult) {
        uiState = UiState.Registering(uri = uri, fileName = fileName, cloakResult = cloakResult)
        Thread {
            val result = ApiClient.register(cloakResult.hash)
            mainHandler.post {
                uiState = when (result) {
                    is ApiResult.Success -> UiState.Registered(
                        uri = uri,
                        fileName = fileName,
                        cloakResult = cloakResult,
                        registerResult = result.data
                    )
                    is ApiResult.Failure -> UiState.Error(
                        message = result.message,
                        failedStep = FailedStep.REGISTER,
                        uri = uri,
                        fileName = fileName,
                        cloakResult = cloakResult
                    )
                }
            }
        }.start()
    }

    ConsentShieldScreen(
        state = uiState,
        previewBitmap = previewBitmap,
        cloakedBitmap = cloakedBitmap,
        onChoosePhoto = { launchPicker() },
        onProtectPhoto = {
            val current = uiState as? UiState.Picked ?: return@ConsentShieldScreen
            uploadForCloak(current.uri, current.fileName)
        },
        onRegisterConsent = {
            val current = uiState as? UiState.Result ?: return@ConsentShieldScreen
            registerConsent(current.uri, current.fileName, current.cloakResult)
        },
        onRetry = {
            val err = uiState as? UiState.Error
            when {
                err?.failedStep == FailedStep.CLOAK && err.uri != null && err.fileName != null ->
                    uploadForCloak(err.uri, err.fileName)
                err?.failedStep == FailedStep.REGISTER &&
                    err.uri != null && err.fileName != null && err.cloakResult != null ->
                    registerConsent(err.uri, err.fileName, err.cloakResult)
                else -> uiState = UiState.Idle
            }
        },
        onReset = { uiState = UiState.Idle }
    )
}

@Composable
fun ConsentShieldScreen(
    state: UiState,
    previewBitmap: Bitmap?,
    cloakedBitmap: Bitmap?,
    onChoosePhoto: () -> Unit,
    onProtectPhoto: () -> Unit,
    onRegisterConsent: () -> Unit,
    onRetry: () -> Unit,
    onReset: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 32.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        HeaderBlock()

        when (state) {
            is UiState.Idle -> {
                PrimaryActionButton(
                    label = "Choose photo",
                    onClick = onChoosePhoto
                )
            }

            is UiState.Picked -> {
                SectionCard(title = "Selected photo") {
                    if (previewBitmap != null) {
                        Image(
                            bitmap = previewBitmap.asImageBitmap(),
                            contentDescription = "Selected photo preview",
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 180.dp, max = 300.dp)
                                .clip(RoundedCornerShape(8.dp)),
                            contentScale = ContentScale.Crop
                        )
                    }
                    Text(
                        text = state.fileName,
                        style = MaterialTheme.typography.bodyMedium,
                        color = NeutralMuted
                    )
                }
                PrimaryActionButton(
                    label = "Protect this photo",
                    onClick = onProtectPhoto
                )
                SecondaryActionButton(
                    label = "Choose another photo",
                    onClick = onChoosePhoto
                )
            }

            is UiState.Loading -> {
                ProgressCard(message = "Applying adversarial cloak…")
            }

            is UiState.Result -> {
                CloakResultContent(
                    cloakResult = state.cloakResult,
                    cloakedBitmap = cloakedBitmap ?: previewBitmap
                )
                PrimaryActionButton(
                    label = "Register consent",
                    onClick = onRegisterConsent
                )
                SecondaryActionButton(
                    label = "Start over",
                    onClick = onReset
                )
            }

            is UiState.Registering -> {
                ProgressCard(message = "Registering consent on-chain…")
            }

            is UiState.Registered -> {
                ReceiptCard(
                    cloakResult = state.cloakResult,
                    registerResult = state.registerResult
                )
                SecondaryActionButton(
                    label = "Protect another photo",
                    onClick = onReset
                )
            }

            is UiState.Error -> {
                SectionCard(title = "Could not complete request") {
                    Text(
                        text = state.message,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.error
                    )
                }
                PrimaryActionButton(
                    label = "Retry",
                    onClick = onRetry
                )
                SecondaryActionButton(
                    label = "Start over",
                    onClick = onReset
                )
            }
        }
    }
}

@Composable
private fun CloakResultContent(
    cloakResult: CloakResult,
    cloakedBitmap: Bitmap?
) {
    val clipboard = LocalClipboardManager.current
    var copied by remember(cloakResult.hash) { mutableStateOf(false) }

    SectionCard(title = "Cloaked photo") {
        if (cloakedBitmap != null) {
            Image(
                bitmap = cloakedBitmap.asImageBitmap(),
                contentDescription = "Cloaked photo",
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 180.dp, max = 300.dp)
                    .clip(RoundedCornerShape(8.dp)),
                contentScale = ContentScale.Crop
            )
        } else {
            Text(
                text = "Loading cloaked image…",
                style = MaterialTheme.typography.bodyMedium,
                color = NeutralMuted
            )
        }
    }

    SectionCard(title = "Model predictions") {
        PredictionBar(
            heading = "Original",
            prediction = cloakResult.original,
            barColor = BrandPrimary
        )
        PredictionBar(
            heading = "Cloaked",
            prediction = cloakResult.cloaked,
            barColor = BrandAccent
        )
    }

    SectionCard(title = "Image hash (SHA-256)") {
        Text(
            text = cloakResult.hash,
            style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
            color = NeutralText
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End
        ) {
            TextButton(
                onClick = {
                    clipboard.setText(AnnotatedString(cloakResult.hash))
                    copied = true
                }
            ) {
                Text(
                    text = if (copied) "Copied" else "Copy hash",
                    color = BrandPrimary,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

@Composable
private fun ReceiptCard(
    cloakResult: CloakResult,
    registerResult: RegisterResult
) {
    SectionCard(title = "Consent registered") {
        Text(
            text = "Do-not-train consent is recorded on-chain.",
            style = MaterialTheme.typography.bodyMedium,
            color = BrandAccent,
            fontWeight = FontWeight.Medium
        )
        HorizontalDivider(color = NeutralBorder)
        ReceiptField(label = "Transaction hash", value = registerResult.txHash, monospace = true)
        ReceiptField(label = "Owner", value = registerResult.owner, monospace = true)
        ReceiptField(label = "Image hash", value = cloakResult.hash, monospace = true)
        ReceiptField(label = "Timestamp", value = formatTimestamp(registerResult.timestamp), monospace = false)
    }
}

@Composable
private fun ReceiptField(
    label: String,
    value: String,
    monospace: Boolean
) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = NeutralMuted
        )
        Text(
            text = value,
            style = if (monospace) {
                MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace)
            } else {
                MaterialTheme.typography.bodyMedium
            },
            color = NeutralText
        )
    }
}

private fun formatTimestamp(rawTimestamp: Long): String {
    val millis = if (rawTimestamp > 1_000_000_000_000L) rawTimestamp else rawTimestamp * 1000L
    val formatter = SimpleDateFormat("yyyy-MM-dd HH:mm:ss z", Locale.getDefault())
    return formatter.format(Date(millis))
}

@Composable
private fun PredictionBar(
    heading: String,
    prediction: Prediction,
    barColor: Color
) {
    val pct = (prediction.confidence.coerceIn(0.0, 1.0) * 100).toInt()
    val fraction = prediction.confidence.toFloat().coerceIn(0f, 1f)

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "$heading: ${prediction.label}",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
                color = NeutralText
            )
            Text(
                text = "$pct%",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = NeutralMuted
            )
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(10.dp)
                .clip(RoundedCornerShape(5.dp))
                .background(NeutralTrack)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(fraction)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(5.dp))
                    .background(barColor)
            )
        }
    }
}

@Composable
private fun HeaderBlock() {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = "ConsentShield",
            style = MaterialTheme.typography.headlineLarge,
            fontWeight = FontWeight.Bold,
            color = NeutralText
        )
        Text(
            text = "Everyone else detects AI. We protect people from it, and we prove they said no.",
            style = MaterialTheme.typography.bodyLarge,
            color = NeutralMuted
        )
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = NeutralSurface,
        border = BorderStroke(1.dp, NeutralBorder)
    ) {
        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = NeutralText
            )
            content()
        }
    }
}

@Composable
private fun ProgressCard(message: String) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = NeutralSurface,
        border = BorderStroke(1.dp, NeutralBorder)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            CircularProgressIndicator(color = BrandPrimary)
            Text(
                text = message,
                style = MaterialTheme.typography.bodyLarge,
                color = NeutralText
            )
        }
    }
}

@Composable
private fun PrimaryActionButton(
    label: String,
    onClick: () -> Unit,
    enabled: Boolean = true
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier
            .fillMaxWidth()
            .height(54.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = BrandPrimary,
            contentColor = Color.White
        )
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
private fun SecondaryActionButton(
    label: String,
    onClick: () -> Unit
) {
    OutlinedButton(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, NeutralBorder),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = NeutralText)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.Medium
        )
    }
}
