# VEET Logger

Varun Verma and Elise Harb · Version 1.0.0

VEET Logger is a mobile web app for recording visual environments, screen use and device wear. It supports timed and retrospective entries, offline edits during an open session and CSV export. This repository contains the application source and database schema. It contains no participant data or credentials.

## Setup

Use Node.js 24, npm and a new Supabase project. Run `npm ci` in the repository root.

1. Enable email and password sign-in, disable public registration and anonymous sign-in, and enable the Data API for the public schema. Block outgoing Auth mail. The app uses internal username aliases that could route to external addresses.
2. Apply the [database migration](supabase/migrations/0001_veet_logger.sql) once to the empty project. Review the [access policy tests](supabase/tests/rls.sql) before collecting data.
3. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` to the project origin and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to its publishable or legacy anonymous key. Supply both at build time and startup. Never put an administrator key in the app.
4. On a trusted administrator workstation, run `npm run participant -- USERNAME CODE [SITE]` with a nonidentifying code. Omit the optional site or replace the bracketed argument. Verify the project origin before entering the administrator key and participant password at the hidden prompts.
5. Run `npm run dev` and sign in at [localhost:3000](http://localhost:3000). For production, run `npm run build` followed by `npm start` and serve the app over HTTPS.

## Verification

Run `npm run lint`, `npm run typecheck` and `npm test`. The tests cover task timing, labels, CSV formatting, offline edits and database access policies using in-memory PostgreSQL. Check account isolation and synchronization on your own deployment before collecting data. Keep exports, browser profiles and private settings out of version control.

## Citation and license

Verma V, Harb E. *VEET Logger: A mobile field diary for visual environment and screen use*. Version 1.0.0 [software]. [GitHub](https://github.com/TranquilVarun/veet-logger).

See [CITATION.cff](CITATION.cff), the [MIT license](LICENSE) and the [font licenses](public/fonts-LICENSE.txt).
