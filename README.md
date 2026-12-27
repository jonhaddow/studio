# Studio

A safe, iPad-first AI workshop for building and playing interactive HTML5 games and mini-apps.

## What it does

- **AI Builder:** Chat or speak ideas to Gemini (`gemini-3.5-flash-lite`) to generate and iterate on self-contained HTML5 games and apps, with 1-tap version Undo and remixable starter templates.
- **Air-gapped Sandbox:** Generated apps run in a sandboxed `<iframe>` at `/sandbox/[versionId]` with a strict Content Security Policy (`sandbox allow-scripts; default-src 'none'; connect-src 'none'`) — no network requests, no cookies, no access to the parent app.
- **Family Arcade:** Share finished creations to a public arcade where friends and family can play them without signing in, while signed-in makers can also remix them.
- **Parent Mode & Kid Pairing:** Parents sign in with Google to manage kid profiles, daily prompt budgets, and 6-digit one-time device pairing codes (no passwords or Apple Developer account needed for kids' iPads).

## Tech stack

- SvelteKit 3 (Svelte 5) on Cloudflare Workers
- Cloudflare D1 (SQLite) with Drizzle ORM
- Tailwind CSS v4
- Gemini API (`generativelanguage.googleapis.com`)

## Running locally

```bash
cp .dev.vars.example .dev.vars   # add GOOGLE_CLIENT_SECRET and GEMINI_API_KEY
npm ci
npm run db:migrate:local
npm run dev
```

For end-to-end tests (uses a fake AI responder and isolated local DB):

```bash
npm run test:e2e
```
