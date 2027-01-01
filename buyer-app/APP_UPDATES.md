# Buyer-App application updates

## Android in-app updates

- The app checks `buyer_get_latest_app_version('Android')` on startup and whenever it returns to the foreground.
- The RPC returns release metadata only. It never returns a storage path or a signed URL.
- On update, the app requests a fresh `buyer-package-download` URL (120-second expiry), downloads the APK to app storage, converts it to a content URI, and launches Android's package installer.
- Optional updates show **Plus tard**. If the installed `versionCode` is below `minimum_version_code`, the update is mandatory.
- Android keeps app data when installing over the existing package, provided the package ID and signing certificate are identical.

### Release requirements

1. Increase Android `versionCode` for every published build. Never reuse or lower it.
2. Keep the same Android application ID: `com.europeansatfeed.buyerapp`.
3. Sign every release with the exact same keystore and certificate as the installed app. A different signing key makes Android reject an in-place update.
4. Set `minimum_version_code` to the oldest build allowed to continue; set it equal to the new `version_code` to force everyone onto that release.
5. Keep release notes concise; they are displayed in the update prompt.

**Important:** the previously generated run #55 APK was debug-signed. A production-signed APK cannot update that installation unless it uses the identical debug signing certificate. The production signing key is not available in this repository workflow yet, so a real upgrade over run #55 cannot be certified until the signing path is resolved. Do not treat a debug APK as a production release.

## Windows / macOS / iOS

The Owner Console stores platform, application name, version name, build/version code, minimum supported code, file, status (Coming Soon / Published / Hidden), and release notes for Windows, macOS, iOS, and Android.

For now, the free PC route is the installable PWA. A separate signed Tauri desktop project with auto-updater is a later phase; no unsigned .exe/.dmg updater is advertised.

## PWA updates

The service worker announces a newly installed worker to open clients. The PWA displays a localized **New version available — Reload** toast and reloads only when the user chooses it.
