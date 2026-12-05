# Decisions

Each entry: id, decision, reason. Later entries override earlier ones.

- D01 Intake: no questions sent. Every open point is covered by the brief's defaults (brand Mercury on
  screen, dark only, Resend + console mailer, no invented domains, WebGL only in the landing hero with a
  static fallback). Logged instead of asked so the run starts at once.
- D02 The earlier cook run (light-haze voxel landing, 2026-12-04) conflicts with "dark only, one identity".
  Archived to cook/archive/voxel-2026-12-04/; the voxel landing is replaced, not resumed.
- D03 Frontend of record is titan717/mercury (code: src/m + apps/landing). api.secrets README pointing to
  titan717/secrets is stale and gets fixed. apps/web in api.secrets is never edited.
- D04 Auth contract v2 lives in cook/plan.md until packages/shared/src/auth.ts lands, then the shared
  package is the source of truth and is mirrored into mercury/packages/contracts.
- D05 Access token in memory, refresh token in an HttpOnly cookie scoped to /v1/auth. Cross-site deploys
  (Vercel app + Render API) need SameSite=None; Secure. Browsers that block third-party cookies (Safari ITP)
  lose silent refresh and must sign in again after 15 minutes of a closed tab; the README recommends
  serving the API on a sibling subdomain of the app (same site) to avoid this.
- D06 WebSocket auth moves from `?token=` (leaks into logs) to a first `auth` frame. `?token=` stays
  accepted when NODE_ENV is not production, for old clients during development.
- D07 Enumeration-safe signup: 202 for new and existing emails; the verify link signs you in. Residual
  side channel (try to sign in right after signing up) is accepted and mitigated by per-account rate limits
  and the owner notification email.
- D08 Machine has 2 cores: at most four working agents at once, each running one heavy command at a time.
- D09 pnpm via corepack installed into ~/.local/bin (global symlink not permitted on this box).
