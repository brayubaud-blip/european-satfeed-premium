# European Satfeed Premium — Buyer App

Private buyer-facing Expo / React Native app. The current UI remains mock-only.

## Local development

Requirements: Node.js LTS and npm.

\`\`\`bash
npm install
npm run start
\`\`\`

Useful scripts:
- \`npm run android\`
- \`npm run ios\`
- \`npm run web\`
- \`npm run typecheck\`

## UI status

- Login / Register / Profile remain preview-only.
- Download screen is available from the Profile header.
- Platform selector: Windows, macOS, iOS and Android.
- Windows MSI and NSIS cards are layout placeholders. No installer binaries, verified sizes or download URLs have been published; their buttons explain this instead of linking to invented files.
- macOS, iOS and Android are labelled as upcoming.
- The brand image uses the same public logo URL currently configured in the main site's \`site_settings.visual.logoUrl\`.
- The local launcher icon is not yet generated: Expo requires a local raster asset. The GitHub / Supabase connector runtime could inspect the URL and metadata but could not download the image bytes into the repository. No replacement icon is used.

## TypeScript / dependency review

- Expo, React, React Native, TypeScript and React types are declared.
- \`react-dom\` and \`react-native-web\` are declared for the Expo web target.
- Relative imports were reviewed statically.
- An actual \`npm install\` and \`npx tsc --noEmit\` could not be run in the available execution environment because outbound DNS/network access to GitHub/npm is unavailable. The GitHub connector can write repository files but is not a local Node.js build environment.

## Backend preparation (not deployed or applied)

- \`supabase/migrations/002_buyer_layer.sql\` is prepared only. It has NOT been applied to the Supabase project.
- \`supabase/functions/buyer-auth-link\` and \`buyer-request-access\` are source-only. They have NOT been deployed.
- Existing \`satfeed_*\` tables and functions are referenced but not altered.
- The existing Telegram bot Edge Function is not changed.
- The request function expects the existing bot token plus \`SATFEED_DRIVE_CHAT_ID\` and \`SATFEED_COMPS_TOPIC_ID\` secrets at deployment time. The current database config table does not contain the chat/topic identifiers, and the available connector does not expose function secrets for inspection.

## Auth session behavior

\`lib/supabase.ts\` currently sets:
- \`persistSession: true\`
- \`autoRefreshToken: true\`
- \`detectSessionInUrl: false\`

Native token storage uses AsyncStorage and auto-refresh is paused while the app is backgrounded. Supabase Auth dashboard session limits could not be read through the available Supabase connector API.

## Safety boundaries

No main-site files, Supabase tables, Edge Functions, bot workflows, quotas, Drive records or member data are modified by this UI / source-preparation branch.