# Studio

App-specific notes (shared household stack commands and workflow are in the `app-stack` skill).

- **Auth model:** Two session types share the `session` cookie (`studio_session` for Google-authenticated parents, `studio_device` for paired kid devices). `locals.user` is set for parents (who can also act as any kid profile when testing/building) and `locals.kid` is set for paired kid devices. Signed-out visitors have read-only access to the Arcade (`/`), shared creations (`/project/[id]`), and their current sandboxed version (`/sandbox/[id]`); all Workshop, Parent Mode, and write actions require sign-in.
- **Sandbox security:** `/sandbox/[id]` serves generated HTML with `Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none';` and `X-Frame-Options: SAMEORIGIN`. Never add `allow-same-origin` or relax `connect-src`.
- **Fake AI in tests:** When `FAKE_AI=1` is set in the environment (Playwright e2e), `src/lib/server/gemini.ts` returns deterministic, valid HTML5 games without calling the Gemini API.
- **E2E port:** `5193` (override with `E2E_PORT`).
