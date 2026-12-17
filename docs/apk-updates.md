# In-app Android updates

The V3 Android app checks the public GitHub release `version-3.0-latest` at startup. When its manifest has a higher Android `versionCode`, the app prompts the owner to download the APK. It reports download progress, verifies the SHA-256 digest from the manifest, and opens Android's package installer. Android still asks the owner to approve the install; the app cannot install silently.

The Android build workflow keeps its 30-day ZIP artifact for manual downloads and also publishes the raw APK and `update.json` as GitHub release assets. The app downloads the raw APK, so no ZIP extraction or WhatsApp transfer is needed.

## Publishing another update

1. Keep the Android package name `com.saloncashflow.app` and the release signing identity unchanged.
2. Increase `expo.android.versionCode` in `app.json` for every APK update and update `expo.version` for the displayed version.
3. Push the change to `version-3.0`. The workflow builds the APK, makes a manifest with its SHA-256 digest, and replaces the assets on `version-3.0-latest` only after a successful build.
4. Open Salon Cashflow while online. It checks for the version at app startup and prompts when a newer code is available.

Android only accepts an in-place update when the installed app and downloaded APK have the same package name and signing certificate. V3 continues to use the Expo-generated Android release signing configuration from the existing workflow. Before switching to a different signing key, validate the key against the APK currently installed on the salon phone; a mismatched signature cannot update that install in place.
