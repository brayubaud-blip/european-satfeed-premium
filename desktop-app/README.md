# European Satfeed Premium — Desktop

This is the native desktop shell for the existing Buyer App.

- Runtime: Tauri 2 (native Windows/macOS application window; no browser tab or PWA installation).
- UI: the shared Expo/React Native Web export from `../buyer-app`, bundled locally into the desktop installer.
- Windows packages: NSIS `.exe` and `.msi`.
- macOS package: universal `.dmg` for Apple Silicon and Intel.
- Replaceable launcher artwork: generated in CI from `buyer-app/assets/icon.png.b64`; replace that source with the approved official icon when available.
- Updates: Tauri Updater is intentionally not enabled yet. It can be added later with signed updater metadata and release signing keys.

The app authenticates against the existing Supabase Buyer-App backend. No bot, catalogue, or existing satfeed tables are part of the desktop wrapper.
