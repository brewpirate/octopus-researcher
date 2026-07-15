# Mastra · Server (middleware / auth) (verified, v1.50.1)

Verified facts + options; use **deferred**. Mastra runs a **Hono** server; custom routes via `registerApiRoute` (D11 hosts our HTMX + run-state API + SSE here). Stable.

## Middleware
`server.middleware[]` (global, optional `path`) or per-route `registerApiRoute({ middleware })`. Each gets Hono `(c, next)`: return a `Response` → short-circuit; `next()` → continue. Runs **before** per-route auth. Uses: request logging, CORS, populating `RequestContext`.

## Populating RequestContext
`c.get('requestContext').set(key, value)` from request data (headers, path, body) → flows downstream to **per-task model selection** and **trace metadata** (`requestContextKeys`, `tracing.md`). This is how `runId` / `subject` / `tier` enter a request.

## Auth + per-user isolation
`server.auth.authenticateToken(token)` + **`mapUserToResourceId(user)`** → sets `MASTRA_RESOURCE_ID_KEY`. The server then **automatically**: filters thread listing to the owner, returns **403** on another user's thread, forces thread creation to the user's id, validates message ops. Client `?resourceId=other` is overridden by the auth value. `getAuthenticatedUser({ mastra, token, request })` resolves the user inside middleware; `MASTRA_THREAD_ID_KEY` overrides the client thread id.

## Relevance to our design (facts, not decided)
- **The HTMX / Hono hosting layer (D11):** our HTMX pages, run-state API, and SSE mount as `registerApiRoute` handlers on this server; middleware is where request logging + `RequestContext` population (runId / subject / tier) live.
- **Built-in multi-user isolation (bears on D4 / product scope):** the deferred multi-user path flagged "reopens auth + per-user data isolation." Mastra answers the isolation half natively — `mapUserToResourceId` → automatic thread / memory scoping + 403 enforcement (ties to `memory.md` resource scoping). Going multi-user later needs auth wiring, **not** custom isolation code.
- **Single-user default (D-scope) needs none of this:** single-user-local skips auth; middleware still useful for logging + `RequestContext`.

## Citations
Sources: [docs/server/middleware](https://mastra.ai/docs/server/middleware) · [docs/server/request-context](https://mastra.ai/docs/server/request-context) · [reference/server/register-api-route](https://mastra.ai/reference/server/register-api-route). Symbols: `server.auth` (`authenticateToken` / `mapUserToResourceId`), `MASTRA_RESOURCE_ID_KEY` / `MASTRA_THREAD_ID_KEY`. *(Links verified in `llms.txt`; v1.50.1.)*
