# CORTEX AI

CORTEX AI is a property intelligence operating system. The existing 3D brain,
question environment, Welcome experience, Master Accountant workspace and
CORTEX/Concierge interface are preserved. The shared intelligence runtime lives
in `src/lib/cortex/`.

## Connecting live services

Set secrets only through **Settings → Environment variables** for a deployment,
or in a local `.env.local` file that is never committed. `.env.example` lists
every variable with empty values. Never paste secrets into chat, source code,
logs or client-side `NEXT_PUBLIC_*` variables (except the Supabase anon key,
which is designed to be public).

### 1. Model provider (required for CORTEX answers)

CORTEX uses the AppJet-supported Openbase gateway by default; it is an
OpenAI-compatible chat-completions endpoint. Any other OpenAI-compatible
endpoint can still be selected through the `CORTEX_MODEL_*` variables.

| Variable | Required | Notes |
| --- | --- | --- |
| `OPENBASE_API_KEY` | Yes for Openbase | Server-only AppJet gateway key. |
| `OPENBASE_MODEL_NAME` | No | Provider-prefixed model slug. Defaults to `openai/gpt-5.6-luna`. |
| `OPENBASE_BASE_URL` | No | Defaults to `https://api.openbase.ai/v1`. Must be HTTPS, with no embedded credentials, query or fragment. |
| `CORTEX_MODEL_API_KEY` | No | Fallback for a custom OpenAI-compatible provider when no Openbase key is set. |
| `CORTEX_MODEL_NAME` | With custom provider | Exact model identifier supported by that provider. |
| `CORTEX_MODEL_BASE_URL` | No | Custom endpoint; defaults to `https://api.openai.com/v1` when using a custom key. |
| `CORTEX_MODEL_TIMEOUT_MS` | No | Integer from `5000` to `120000`. Defaults to `60000`. |
| `CORTEX_MODEL_MAX_TOKENS` | No | Integer from `256` to `32000`. Defaults to `4000`. |
| `CORTEX_MODEL_TEMPERATURE` | No | Number from `0` to `1`. Defaults to `0.4`. |

If required values are absent or any configured value is invalid, CORTEX
returns a clear `MODEL_NOT_CONFIGURED` error and the status panel lists the
variable names. It does not pretend a model is connected.

### 2. Tavily research (required for live approved-source research)

| Variable | Required | Notes |
| --- | --- | --- |
| `TAVILY_API_KEY` | Yes for research | Server-only Tavily API key. Research is restricted to CORTEX's approved authoritative domains. |

Without this key, research remains unavailable with a clear
`RESEARCH_NOT_CONFIGURED` response. Snippets or answers are never fabricated.
If Tavily rejects the key, the API reports `RESEARCH_PROVIDER_AUTH` without
exposing the key.

### 3. Supabase authentication (required for live user accounts)

Connect Supabase in **Settings → Supabase** (recommended), or set both values in
**Settings → Environment variables**:

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | HTTPS Supabase project URL, e.g. `https://your-project.supabase.co`, with no credentials, query or fragment. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/publishable key. A `service_role` key is rejected because it must never ship to the browser. |

In the Supabase dashboard, enable the Email provider under Authentication →
Providers, and add your deployed site URL plus `<site-url>/auth/callback` to
Authentication → URL Configuration → Redirect URLs. Then verify that sign-up,
sign-in, sign-out, password recovery and protected routes work.

Authentication behavior:

- When both Supabase values are valid, API identity comes only from the verified
  Supabase session. Unauthenticated API requests return `401`.
- If one value is present but the configuration is incomplete or invalid, the
  API refuses requests with a clear `AUTH_NOT_CONFIGURED` `503` error instead
  of falling back to a local workspace.
- If no Supabase values are set at all, local development uses an explicitly
  unauthenticated `local-workspace` cookie identity. This mode is not
  production authentication and must not be deployed publicly.
- When Supabase is connected, conversations, workspace memory, knowledge and
  feedback are stored in user-scoped Supabase tables protected by row-level
  security. Apply `supabase/migrations/20261229030000_cortex_persistence.sql`
  through the linked Supabase project before using the live workspace.
- Without Supabase, local development data remains isolated per local identity
  in server process memory and resets when the server restarts.

## Server-side validation and safe status

`src/lib/cortex/server/env.ts` validates every CORTEX environment variable on
the server and `GET /api/cortex/status` exposes the result. The response includes
only variable names, `missing`/`invalid` states and non-secret messages; it never
returns credential values. The same validation drives missing-credential errors
in `/api/cortex/ask`, `/api/cortex/research` and the identity resolver.

## Verification checklist

Run these after configuration or code changes:

```bash
npm run typecheck
npm run build
```

Then sign in (when Supabase is configured) and check:

1. `GET /api/cortex/status` reports `model.configured`, `research.configured`
   and `auth.configured` values. All should be `true` before a public launch.
2. Ask a real question in CORTEX AI and in the Concierge input. Both must use
   the shared runtime and return a model-backed answer from the configured
   provider.
3. Run a research question and confirm approved-source results, URLs,
   retrieval dates and evidence levels are returned.
4. Create an account, sign out, sign back in and confirm a second account
   cannot read the first account's conversations or memories.
5. Re-run the AppJet dependency security check before deploying.

Deployment must wait until the model provider, Tavily research and Supabase
authentication have all been configured and those live checks pass.
