# European Satfeed Premium — Buyer App

Private buyer-facing Expo / React Native app. Download is fail-closed: the application list is hidden unless Supabase Auth has a live session and the server confirms an Owner identity or an approved Buyer identity linked through Telegram or Discord. A stored, matching buyer Gmail avoids a second confirmation step.

## Local development

Requirements: Node.js 22.13+ and npm.

```bash
npm install
npm run start
```

Useful scripts:
- `npm run android`
- `npm run ios`
- `npm run web`
- `npm run typecheck`

## UI and brand

- Login, Register, Profile and Download use the same public brand image URL already configured in the main site's `site_settings.visual.logoUrl`.
- The image is cropped square in the in-app logo and wide in profile / Download banners. The wordmark is condensed white + `#E7FF38`.
- The native launcher icon is not yet generated: Expo requires a local raster asset. The connected GitHub/Supabase tools expose the public image URL and metadata but did not provide its binary bytes to the terminal workspace. No substitute artwork has been fabricated.
- Download is rendered only inside buyer-app/. It requires buyer_get_my_access_state() to return linked=true, verified=true and approved=true. Owners are recognized by verified Telegram ID, verified Owner Gmail, or a server-registered numeric Discord ID. Buyers may use Telegram or Discord; a stored matching buyer Gmail is sufficient without a second OTP. User-editable profile fields are never accepted as identity proof.
- No production-signed Android release is published yet. The existing GitHub Actions Android artifact is a debug APK; it is not the final distribution build. Supabase Free Storage currently limits individual uploads to 50 MB, so the 144 MB extracted debug APK cannot be published there.
- The platform selector and profile-to-Download navigation are wired in the preview UI. Telegram verification is not simulated as a successful member login.

## TypeScript / dependency review

- Expo SDK 58, React 19.3, React Native 0.88 and React Native Web 0.21 are aligned with Expo's SDK 58 compatibility matrix.
- `expo`, `react`, `react-native`, `react-dom`, `react-native-web`, `typescript` and `@types/react` are declared in `package.json`.
- All relative imports across the app's TypeScript / TSX files were checked against the GitHub tree; no missing local import was found.
- `npm install` and `npx tsc --noEmit` were not executable here. Node 22.16 is present, but the terminal cannot resolve `github.com` (DNS/network failure), so it cannot clone the repository or download npm dependencies. The GitHub connector can inspect and commit files but does not provide a local Node build environment.

## Backend preparation — not deployed or applied

- `supabase/migrations/002_buyer_layer.sql` is prepared only and has NOT been applied to production. It creates isolated `private.buyer_app_links`, `private.buyer_app_requests`, one-time Telegram login replay protection, and the server-side confirmed-Gmail gate. It does not alter existing owner-device tables.
- The four client-facing RPCs are `SECURITY DEFINER`, use an empty fixed `search_path`, and grant execution only to `authenticated`. Internal helper RPCs are executable only by `service_role`; the underlying buyer tables remain in the non-exposed `private` schema.
- `buyer-auth-link` verifies Telegram Login HMAC server-side, rejects payloads older than five minutes, consumes each payload hash once, checks `satfeed_buyers.status = 'approved'`, links/creates the Auth identity, and returns a one-time Supabase magic-link token hash. Its function config sets `verify_jwt = false` because the Telegram HMAC is its own authentication proof.
- `buyer-request-access` requires a valid Supabase JWT (`verify_jwt = true`), verifies the member through the buyer RPCs, and hands the request to the existing Satfeed queue in the Bot Comps Access topic. It uses the existing `TELEGRAM_BOT_TOKEN` project secret and existing topic destination; no new chat/topic secrets are required.
- Quota handling deliberately preserves the existing flow: `satfeed_consume_daily_access` is a read-only preflight; `satfeed_enqueue_drive_request` queues the request; the existing `satfeed-drive` function calls `satfeed_record_daily_access` only after successful Drive sharing. This avoids charging failed requests or double-counting. No `satfeed_*` table/function is modified.
- Neither migration nor Edge Functions have been applied/deployed. The existing `satfeed-telegram` function and bot remain untouched.

## Auth session settings

`lib/supabase.ts` sets:
- `persistSession: true`
- `autoRefreshToken: true`
- `detectSessionInUrl: false`

Native token storage uses Expo SecureStore (OS-backed secure storage), and auto-refresh is paused while the app is backgrounded. The Supabase connector does not expose the Auth dashboard's Time-box user sessions, Inactivity timeout, or Single session per user settings, so those three project-level values could not be verified or changed through the available API.

## Safety boundaries

This branch changes only files under `buyer-app/`. It does not modify the main site's code, Supabase production schema/data, deployed Edge Functions, bot workflows, quotas, Drive records, member data, or Storage.


## Automated builds

- `.github/workflows/buyer-app-build.yml` runs on pushes to `download-project-prep` when `buyer-app/**` changes, and can also be started manually from GitHub Actions.
- `european-satfeed-buyer-app-android-debug-apk` contains the installable unsigned debug APK. Download it from the workflow run's **Artifacts** section. Debug APKs are installable for testing; they are not a Play Store release.
- `european-satfeed-buyer-app-web-pwa` contains the Expo static Web export, PWA manifest, neutral typographic placeholder icon and service worker. It must be hosted over HTTPS to enable installation/offline shell.
- The PWA placeholder icon is deliberately typographic, not a fabricated brand logo; replace it with the approved official raster/vector asset when supplied.
- `eas.json` contains preview APK and production Android App Bundle profiles for a future EAS workflow. EAS builds need an Expo account/token and a linked EAS project ID; no token or secret is committed.
- iOS configuration is prepared with bundle identifier `com.europeansatfeed.buyerapp`. A physical-device/TestFlight/App Store build requires Apple signing credentials and the paid Apple Developer Program. Unsigned simulator builds are a separate target and are not an installable iPhone release.
- Windows has no Expo/React Native Windows target configured here. The Web PWA is the supported Windows install path. A native `.exe`/`.msi` needs a separate Windows desktop wrapper (for example Tauri/Electron) and its own packaging/signing workflow.
- Builds are not deployment: these artifacts do not publish to Cloudflare, Supabase or the public site.


## Owner catalogue content management

- The Catalogue screen shows a `＋ ADD CONTENT` action only for the verified Owner role. It opens the Owner Console; all mutations are still rejected by server RPCs unless the signed-in user is the Owner in the private Buyer-App link.
- The Owner Console lists all Buyer-App records, including Hidden and Coming Soon. It supports add, edit, category move, title/player/match/description/link changes, Comp/Folder type, status changes, content deletion, cover removal, URL-based covers and image upload from the device/browser.
- Cover uploads use the dedicated `buyer-catalog-covers` Storage bucket. The bucket is public for image delivery only; upload, replace and delete policies require the server-verified Owner helper. Private content links are not stored in Storage and are never included in the member catalogue listing.
- Buyer-App content tables stay in the non-exposed `private` schema with RLS enabled and direct client table privileges revoked. Owner inventory and all mutations use authenticated RPCs with a server-side Owner check. Members can retrieve a private link only through the gated `buyer_catalog_get_link` RPC for Published content.
- Statuses: Published (member can open), Coming Soon (visible but no link), Hidden (Owner only). Existing ~700 public catalogue items are not copied or altered; they must be explicitly imported/mapped later.
- Migration `003_buyer_catalog_channels.sql` is prepared on this branch only. It has not been applied to Supabase production, so the UI will show the migration/access warning until the migration is applied and verified.


## Buyer-App redesign (2027-01-01)

- The portal now offers Windows, macOS, iOS and Android tabs with a neutral app-logo placeholder, five language choices (FR / EN / CN / IN / PT), and one-click signed downloads.
- Owner publishing uses the active platform, derives the displayed app name from the selected filename, stores file size and publication date, and provides Publish / Hide / Delete actions.
- The portal and native Login / Download screens offer Telegram and Discord. Discord requests only `identify email`; Supabase Auth handles OAuth authorization-code state and PKCE. The Discord callback is `https://afipejmgjkigcbohsxkt.supabase.co/auth/v1/callback`.
- Discord IDs are numeric and unique. Owner recognition uses the verified Owner Gmail or an explicit server-side Discord ID allowlist; a Discord username is never an Owner credential.
- The production Discord provider still requires the Client ID and Client Secret to be configured in Supabase Auth. Do not commit the Client Secret.
