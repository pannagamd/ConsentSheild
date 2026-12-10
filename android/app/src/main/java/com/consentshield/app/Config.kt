package com.consentshield.app

/**
 * App-wide configuration constants (BuildConfig-free).
 */
object Config {
    /**
     * Base URL of the ConsentShield backend.
     *
     * Default `http://10.0.2.2:3000` points to the host machine from an Android emulator.
     * For a physical phone on the same Wi-Fi, replace with your laptop's LAN IP, e.g.:
     * `const val BASE_URL = "http://192.168.1.42:3000"`
     */
    const val BASE_URL = "http://192.168.23.122:3000"
}
