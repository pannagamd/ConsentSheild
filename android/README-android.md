# ConsentShield Android Client

Single-activity, single-screen Kotlin + Jetpack Compose client for ConsentShield. Uses only the Android and Kotlin standard libraries (`HttpURLConnection`, `org.json.JSONObject`, `BitmapFactory`, `ActivityResultContracts.PickVisualMedia`).

## How to Run

1. Open `android/` in Android Studio (or build from the command line with Gradle 8.14 / Java 17).
2. Make sure the Next.js backend is running on port `3000`.
3. Connect an Android phone (USB debugging enabled) or start an Android emulator (`minSdk 24`).
4. Run the `app` configuration from Android Studio, or build and install the debug APK via `adb`.

## How to Change the Base URL

Edit `BASE_URL` in `app/src/main/java/com/consentshield/app/Config.kt`:

```kotlin
object Config {
    const val BASE_URL = "http://192.168.23.122:3000"
}
```

- **Android Emulator:** use `http://10.0.2.2:3000` (points to the host machine's `localhost:3000`).
- **Physical Phone:** use `http://<BACKEND_LAPTOP_LAN_IP>:3000` and ensure both devices are on the same Wi-Fi network.
- **Offline UI Testing:** set `ApiClient.mockMode = true` in `app/src/main/java/com/consentshield/app/ApiClient.kt` to use fixed sample responses after a 1.5 s delay.

## How to Build and Install the Debug APK

Build from `android/`:

```powershell
.\gradlew.bat assembleDebug
```

*(If `gradlew.bat` is not present, run your local Gradle 8.14 `gradle assembleDebug`.)*

The APK is output at:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

Install onto a connected phone or emulator:

```powershell
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Known Issues & Demo Notes

- **Cleartext HTTP:** `android:usesCleartextTraffic="true"` is enabled in `AndroidManifest.xml` for the local hackathon demo only. Do not ship this in production.
- **30-second timeout:** `ApiClient` uses a 30 s connect/read timeout (`TIMEOUT_MS = 30_000`). If cloaking on CPU takes longer than 30 s, the request will time out with a Retry button.
- **Cloak model scope:** As noted in `docs/PLAYBOOK.md`, the FGSM cloak is a proof of concept strongest against the model it was crafted on (ResNet-18).
- **No wallet on device:** The app never stores private keys or wallet secrets; `POST /api/register` delegates transaction signing to the backend.
