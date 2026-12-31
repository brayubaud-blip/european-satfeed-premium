# Separate Download portal

The dedicated web portal is served from `/app-download/`. It is separate from the catalogue UI; it is not a second Worker/domain yet.

## Security flow prepared (not deployed)

1. The entry screen exposes only **Continue with Telegram**.
2. Telegram Login Widget signs the identity payload. The Edge Function verifies Telegram's HMAC and 5-minute freshness window.
3. The user confirms a Gmail address through Supabase Auth email OTP.
4. `buyer-auth-link` requires a confirmed Gmail JWT and consumes the one-time Telegram payload hash. A private service-role RPC assigns `role = 'owner'` when the signed Telegram username is `@Njr_edit_10`, the signed Telegram ID matches the `satfeed_buyers` row whose username is `@Njr_edit_10`, or the confirmed Gmail is `bray.ubaud@gmail.com`. Only ordinary buyers must have `satfeed_buyers.status = 'approved'`.
5. `buyer_app_links.role` is the authoritative server-side role. The client calls `buyer_sync_verified_gmail` and `buyer_get_my_access_state`; Owner bypasses buyer approval and daily quota checks. No client-supplied role is trusted.

No installer URL is embedded in the portal. Windows MSI/EXE, macOS, iOS and Android APK cards remain **COMING SOON**.

## Owner package uploads

Migration `buyer-app/supabase/migrations/002_buyer_layer.sql` adds the `role` column, a private `buyer-downloads` bucket, package registry and Owner-only package listing/upsert RPCs. The Edge Function writes server-controlled `app_metadata.role` and `app_metadata.is_owner` after the private RPC has recognized the Owner identity. Owner controls support private upload and package status (`coming_soon`, `published`, `disabled`/hidden).

The current portal intentionally does not generate public or signed download URLs. Package status management is prepared, but published installers are not yet downloadable: a protected signed-download endpoint and buyer-facing package rendering must be added before release.

## Required configuration after Supabase is unlocked

- Supabase Edge Function secret: `TELEGRAM_BOT_TOKEN`. Owner recognition uses the verified Telegram username/ID and confirmed Gmail specified in the migration; no client-side Owner flag or Owner-ID secret is used.
- Supabase Auth: configure Gmail email delivery and the allowed redirect URL for the final portal URL.
- Telegram BotFather: allow the exact portal hostname for the Telegram Login Widget.
- Apply `002_buyer_layer.sql` only after review and explicit go-ahead.
- Deploy `buyer-auth-link` and `buyer-request-access` only after review. Neither was deployed as part of this preparation.

## Important status

This is a preparation branch. No Supabase migration, Storage bucket, Edge Function, bot or production deployment has been changed. The catalogue data itself could not be inspected or restored while the Supabase project is restricted.
