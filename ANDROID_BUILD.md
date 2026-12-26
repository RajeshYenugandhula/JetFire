# Jet Fire — Android Build Guide (Capacitor 8)

This project is configured for Android using **Capacitor 8** with application ID **`com.rajesh.jetfire`**.

> **Note:** An APK has **not** been generated inside the cloud build environment because the Java JDK and Android SDK are not installed there. All web assets, native Android project files, immersive configuration, icons, and splash screens are ready to compile locally with Android Studio or Gradle.

---

## Prerequisites

1. **Node.js** `22+` (LTS)
2. **Android Studio** (includes Android SDK, Build-Tools, and JDK 21)
3. Set `ANDROID_HOME` (or open the `android/` folder once in Android Studio so it writes `android/local.properties` automatically).

---

## 1. Secure Backend Setup (Required for Tactical Flight Debrief)

The **Gemini API key (`GEMINI_API_KEY`) must NEVER be placed inside the Android app**.  
The Android app communicates over **HTTPS** with your deployed Express backend (`server.ts`).

1. Deploy the Express backend (`npm run build && npm start`) to a public HTTPS host (e.g. Cloud Run, Render, Fly.io, Railway).
2. Set these **server-side** environment variables on the backend host:
   - `GEMINI_API_KEY=<your Gemini API key>`
   - `NODE_ENV=production`
   - `ALLOWED_ORIGINS=` *(optional — `https://localhost` for Capacitor Android is already allowed automatically)*
3. Verify the backend is healthy by visiting:
   ```text
   https://YOUR-BACKEND-HOST/api/health
   ```
4. For the Android build, create a local `.env.production.local` (already git-ignored) with **only** the public HTTPS backend URL:
   ```env
   VITE_API_BASE_URL=https://YOUR-BACKEND-HOST
   ```
   *(Never add `GEMINI_API_KEY` or any `VITE_GEMINI_*` variable here.)*

---

## 2. Build & Sync Web Assets to Android

```bash
npm install
npm run build:android
```

This runs `vite build`, compiles `server.js`, and syncs the latest `dist/` bundle and plugins into `android/`.

---

## 3. Build a Debug APK

### Option A — Android Studio (Recommended)
```bash
npm run cap:android
```
Wait for Gradle sync to finish, then select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

### Option B — Command Line (Gradle)
```bash
cd android
./gradlew assembleDebug
```
Output APK:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```
Install directly onto a connected Android device (with USB debugging enabled):
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

---

## 4. Build a Signed Release APK (or Play Store AAB)

### Step 1 — Generate a Signing Keystore (One Time)
Keep this file **private** and never commit it to Git:
```bash
keytool -genkey -v -keystore jetfire-release.keystore \
  -alias jetfire -keyalg RSA -keysize 2048 -validity 10000
```

### Step 2 — Build & Sign
- **In Android Studio:**  
  **Build → Generate Signed Bundle / APK → APK** (or **Android App Bundle** for Google Play) → choose `jetfire-release.keystore`, enter passwords/alias, select **release**, and click **Create**.
- **Output:**
  ```text
  android/app/build/outputs/apk/release/app-release.apk
  ```

### Updating the Version
Before publishing updates, increment `versionCode` and `versionName` inside `android/app/build.gradle`.

---

## Included Android Features

- **Application ID:** `com.rajesh.jetfire`
- **Orientation:** Locked to `sensorLandscape` (both landscape rotations supported without reloading WebGL)
- **Immersive Gameplay:** Sticky fullscreen hiding both status bar and navigation bar, edge-to-edge display cutout support, and `FLAG_KEEP_SCREEN_ON`
- **Hardware Back Button:** Pauses active gameplay, resumes when paused, returns to title from debrief, and exits cleanly from the title screen
- **Touch Controls:** Multi-touch virtual pitch/roll stick, yaw rudder buttons, direct throttle slider with afterburner zone, and heat/lock-ring weapon buttons
- **Security:** HTTPS-only `network_security_config.xml`, `usesCleartextTraffic="false"`, `MIXED_CONTENT_NEVER_ALLOW`, explicit CORS allowlist in `server.ts`, `allowBackup="false"`, and zero API keys bundled in the APK
- **Branded Assets:** Generated PNG launcher icons (`mipmap-mdpi` through `mipmap-xxxhdpi`, round & adaptive foreground) and splash screens (`drawable-land-*` & `drawable-port-*`), plus master files in `resources/`
