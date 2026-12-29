# European Satfeed Premium — Buyer App

Isolated Expo + React Native + TypeScript application for European Satfeed Premium buyers.

> This application lives in `buyer-app/` inside the existing website repository. It is intentionally separate from the website source and does not change the public site.

## Stack

- Expo SDK 58 (stable)
- React Native 0.88 + TypeScript
- `@supabase/supabase-js`
- `@react-native-async-storage/async-storage` for persistent native auth storage
- `expo-secure-store` included for a future encrypted-storage implementation

## Setup

Run these commands from this directory:

```bash
npm install
cp .env.example .env
```

Set the two public client variables in `.env`:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (a Supabase anon or publishable key)

Then start Expo:

```bash
npx expo start
```

For web:

```bash
npx expo start --web
```

## Authentication persistence

`lib/supabase.ts` configures Supabase Auth with:

- `persistSession: true`
- `autoRefreshToken: true`
- `detectSessionInUrl: false`
- AsyncStorage on native platforms
- a `localStorage` adapter on web
- an AppState listener that starts token refresh when the native app becomes active and stops it when the app goes to the background

The listener is registered once when the Supabase client module is loaded.

## Security

- Only a public anon/publishable key belongs in this client.
- Never add a Supabase `service_role` key or an `sb_secret_*` key to this app.
- Values prefixed with `EXPO_PUBLIC_` are bundled into the client and are not secrets.
- Database access must be protected by correctly designed Row Level Security policies and server-side authorization.
- The app must not directly change member quotas, bonuses, approvals, or other privileged account state.

## Project boundary

This is only the initial app foundation. No Supabase tables, policies, functions, Storage buckets, website files, bot logic, quota logic, Gmail/Drive workflows, or member records are modified by this scaffold. Database schema work is deliberately deferred to a separate step.
