# AGENTS.md — ASHOSSEND-APP

## Communication
- Talk to me in Arabic. Write code comments, docs and commit descriptions in Arabic (identifiers and commit type prefixes stay in English).
- I am a solo beginner with no Flutter/Dart/SQL experience. Explain briefly what you did after every step, and prefer the simplest solution.
- Work in small sequential tasks. Never start a big refactor without asking.

## Project
Open-source, privacy-first chat app (WhatsApp-like) for Arabic users.
Target: ~500 users. Supports 1:1 chats, groups and channels.
License: MIT (see `LICENSE`, Copyright (c) 2026 Maed Mahfouz). Collect the minimum user data needed.

## Current status (source of truth)
- **What exists now (prototype):** a TypeScript monorepo (npm workspaces) — this is the only runnable code in the repo today.
  - `apps/server`: Node.js (>= 22.5.0) + Express + Socket.IO + `node:sqlite` (`DatabaseSync`). REST + realtime chat, JWT auth. Local DB default: `apps/server/data/ashossend.db`.
  - `apps/web`: React + Vite + Tailwind + Zustand + `socket.io-client`, PWA.
  - `apps/mobile`: Expo / React Native (sideload APK flow). Android build workflow: `.github/workflows/android-apk.yml`.
  - `packages/shared`: shared types, i18n, theme (`packages/shared/src/*`), built to `dist/`.
- **What does NOT exist yet:** no Flutter/Dart app, no `lib/`, no Supabase project/config, no `supabase/migrations/`, no Drift/Riverpod/go_router code.
- **Product decision (target):** the app will be rebuilt/migrated to **Flutter + Supabase**. Do not treat the prototype schema/code as the final architecture. When working on the prototype, keep it simple and compatible with the product direction; when starting Flutter/Supabase work, follow the target rules below and ask before a big rewrite.

## Stack (target — Flutter/Supabase, not implemented yet)
- Client: Flutter (Dart), one codebase.
- Backend: Supabase (Postgres, Auth, Realtime, Storage), self-hosted locally with Docker via Supabase CLI. Hosted free plan is only a later option.
- Local storage / offline-first: Drift (SQLite).
- State management: Riverpod. Routing: go_router. UI: Material 3.
- Structure: feature-first folders, as simple as possible. No Clean Architecture layers beyond what is needed.
- All Supabase calls live in ONE repository layer (`lib/data/`). UI never calls Supabase directly.

## Platforms and priority
1. Linux (Debian) desktop  2. Android (minSdk 24 / Android 7+)  3. Web  4. Windows, macOS  5. iOS (min iOS 15; iPhone 6 cannot be supported).
Dev machine: Debian laptop, 4 GB RAM, 4 cores. Keep builds and Docker services light.

## Features (order of delivery)
1. Auth (email/password, then Google/Apple/phone), 1:1 text chat, offline cache.
2. Groups and channels, typing indicator, online status, read receipts.
3. Images, files (max 500 MB), voice messages, reactions, replies.
4. Search, push notifications (ask me before choosing FCM or an alternative).
5. End-to-end encryption: 1:1 first, then groups. Do not invent your own crypto; use a vetted library and ask me first.

## Language and UI
- Languages in the current prototype: Arabic (`ar`, RTL), English (`en`), French (`fr`), Spanish (`es`) (source: `packages/shared/src/i18n.ts`). Full RTL support.
- For the Flutter target use Flutter l10n (ARB files); never hardcode user-facing strings.
- Visual identity (current repo): default accent crimson red `#D1495B` (changeable in settings), 8 preset accents + custom color (`packages/shared/src/theme.ts`), light/dark appearance, spider/web brand mark (original, inspired asset; see `README.md`). Web fonts: Tajawal/Inter.

## Database rules
- **Prototype (current):** server uses `node:sqlite` in `apps/server/src/db.ts` (tables like `users`, `contacts`, `chats`, `chat_members`, `messages`). This is temporary prototype storage, not the target schema.
- **Target (Supabase/Postgres, when it exists):**
  - All schema changes go through SQL migration files in `supabase/migrations/`. Never change tables only from the dashboard.
  - Enable Row Level Security on every table. Users only read rooms they belong to.
  - Use plain Postgres/SQL, no Supabase-only tricks that block moving hosts.

## Security and privacy (hard rules)
- NEVER write secrets, API keys, passwords, tokens or any sensitive data in code or commits.
- Keep keys in `.env` files that are in `.gitignore`; provide a `.env.example` with empty values.
- Current env example: `apps/server/.env.example` (`PORT`, `JWT_SECRET`, `DB_PATH`, `CLIENT_ORIGIN`). Web/mobile use `VITE_API_URL` / `VITE_APK_URL` / `EXPO_PUBLIC_API_URL` as documented in `README.md`.
- Do not add analytics or trackers. Store only the minimum user data.

## Commands
### Current prototype (works now)
- Package manager: npm workspaces (`package-lock.json` present). Use `npm`, not pnpm/yarn.
- Requires Node.js >= 22.5.0 (for `node:sqlite`).
- Install deps: `npm install`
- Build shared package: `npm run build -w @ashossend/shared`
- Run server + web: `npm run dev` (or `npm run dev:server` / `npm run dev:web`)
- Run mobile (Expo): `npm run dev:mobile`
- Typecheck/build: `npm run check` / `npm run build`

### Target Flutter/Supabase (only after that setup exists in the repo)
- Run local backend: `supabase start` / `supabase stop`
- Apply migrations: `supabase db reset`
- Run app: `flutter run -d linux` (or `-d <android-device>`)
- Analyze / format / test: `flutter analyze`, `dart format .`, `flutter test`

## Code style
- For Flutter/Dart target: follow `flutter_lints`. Small files, clear names, short comments in Arabic.
- For current TS prototype: keep small files, clear names, short comments in Arabic; keep types strict (`npm run check` passes).
- Write unit/widget tests for each feature when a test setup exists. (No automated test suite is configured in the prototype yet.)

## Git
- Commit style: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, ...). One logical change per commit.
- Note: early history (`first commit`, `Add MIT license`) predates this convention.

## Ask me first before
- Running shell commands that install system packages or delete files.
- Adding any new dependency (explain why it is needed).
- Changing database schema, auth flow, or encryption.
- Starting the Flutter/Supabase rewrite or moving/deleting the existing prototype.
