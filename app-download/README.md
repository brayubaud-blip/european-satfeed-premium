# European Satfeed Premium — Download Portal

The member portal is served from `/app-download/`. It uses the existing Supabase Buyer-App identity and approval checks.

## Platform availability

- **Windows / macOS:** only real native Tauri installers are offered. Until a published installer exists, the portal displays **Application PC en préparation**. The browser site and PWA are not presented as the PC application.
- **Android:** the native ARM64 APK is published as version 1.1.0 (21,702,282 bytes). The portal requests a short-lived signed URL from `buyer-package-download` (120 seconds) and starts the browser download.
- **iOS:** availability depends on a separately signed iOS release.

## Owner Console

One unified application form handles Windows, macOS, iOS and Android. The platform controls the accepted file type: Windows `.exe` / `.msi`, macOS `.dmg`, iOS `.ipa`, Android `.apk`. No PWA URL or technical version-code fields are exposed.

## Native desktop

The separate `desktop-app/` project uses Tauri 2 and bundles the shared Buyer-App UI locally inside a native desktop window. GitHub Actions builds Windows NSIS `.exe` + `.msi` and a universal macOS `.dmg`, stores them as workflow artifacts, then publishes them to the private `buyer-downloads` bucket through a service-role-only database function.

The desktop sign-in opens the secure portal in the system browser and returns through the registered `europeansatfeedbuyer://` deep link. Automatic updates are reserved for a later Tauri Updater configuration.

## Protected scope

The portal and desktop work do not alter the Telegram bot versions v65/v57/v5, any `satfeed_*` table, the 33 `public.catalogue` rows, or the 76 Storage objects in `covers`.
