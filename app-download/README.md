# Separate Download portal

The dedicated web portal is served from `/app-download/`. It is separate from the catalogue UI; it is not a second Worker/domain yet.

## Security flow prepared (not deployed)

1. The entry screen exposes only **Continue with Telegram**.
2. Telegram Login Widget signs the identity payload. The Edge Function verifies Telegram's HMAC and 5-minute freshness window.
3. The user confirms a Gmail address through Supabase Auth email OTP.
4. `buyer-auth-link` requires the confirmed Gmail JWT, consumes the one-time Telegram payload hash, checks `satfeed_buyers.status = 'approved'`, and links the verified Telegram identity to that Auth user.
5. The client calls `buyer_sync_verified_gmail` and `buyer_get_my_access_state`; Download is shown only when `linked`, `verified`, `approved`, and `gmail_approved` are all true.

No installer URL is embedded in the portal. Windows MSI/EXE, macOS, iOS and Android APK cards remain **COMING SOON**.

## Owner package uploads

Migration `buyer-app/supabase/migrations/002_buyer_layer.sql` prepares a private `buyer-downloads` bucket and package registry. The Edge Function sets `app_metadata.is_owner` only when Telegram ID matches the server secret `OWNER_TELEGRAM_USER_ID`. Owner upload controls are shown only after the server reports the verified owner claim. Uploads use private object paths and package status is always initialized to `coming_soon`.

The current portal intentionally does not generate public or signed download URLs. A separate protected signed-download endpoint must be added before any uploaded package can be released to members.

## Required configuration after Supabase is unlocked

- Supabase Edge Function secrets: `TELEGRAM_BOT_TOKEN`, `OWNER_TELEGRAM_USER_ID`.
- Supabase Auth: configure Gmail email delivery and the allowed redirect URL for the final portal URL.
- Telegram BotFather: allow the exact portal hostname for the Telegram Login Widget.
- Apply `002_buyer_layer.sql` only after review and explicit go-ahead.
- Deploy `buyer-auth-link` and `buyer-request-access` only after review. Neither was deployed as part of this preparation.

## Important status

This is a preparation branch. No Supabase migration, Storage bucket, Edge Function, bot or production deployment has been changed. The catalogue data itself could not be inspected or restored while the Supabase project is restricted.
