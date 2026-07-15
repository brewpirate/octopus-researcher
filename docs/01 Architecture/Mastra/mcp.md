# Mastra · MCP (client + server) (verified, v1.50.1)

Verified facts + options; use **deferred**. `@mastra/mcp`. **`MCPClient`** consumes remote MCP servers → tools (a source, `tools.md`); **`MCPServer`** exposes *our* tools / agents / workflows to external MCP clients. Neither is core pipeline. Stable.

## Servers & transport (auto-detected)
`servers:{ name:{ … } }`. **`command` + `args` + `env` → Stdio** (local process); **`url` → Streamable HTTP** (falls back to legacy SSE). Per-server `timeout`, `authProvider` (OAuth), custom `fetch` (request-scoped auth), `capabilities`.

## Consuming remote tools (`MCPClient`)
- **`listTools()`** → static, namespaced `server_tool`; connect once → `Agent({ tools })`.
- **`listToolsets()`** → dynamic, `server.tool` map → per-`generate`/`stream` `toolsets` (fresh per request → per-request auth / multi-user).
- **`listToolsWithErrors()`** → tools + per-server connect errors (fail-loud visibility).
- **`resources.list()` / `.templates()`**, `getServerInstructions()`, `disconnect()`, `toMCPServerProxies()` (register external servers in Studio).

## Exposing our pipeline (`MCPServer`)
`MCPServer({ id, name, version, tools, agents, workflows })` — makes our capabilities callable by **external** MCP clients (Cursor, Claude Desktop, …). Agents → **`ask_<key>`** tools (needs `description`), workflows → **`run_<key>`** tools (uses `inputSchema` + `description`; runs `createRun()` → `run.start()`). Transports: `startStdio()` (CLI subprocess), `startSSE()` / **`startHonoSSE()`** (mount on an existing Hono server). **External-only** — not needed to use our own tools / agents internally. Tools read MCP auth via `context.mcp.extra` (direct) / `context.requestContext.get('mcp.extra')` (via agent); optional `fga` / `mapAuthInfoToUser` for authz.

## Security (untrusted servers)
- **`forwardInstructions`** (default **false**) — appends server-advertised instructions **verbatim into the agent system prompt** → a **prompt-injection vector**. Opt-in, **trusted servers only**; inspect via `getServerInstructions()` first. `instructionsMaxLength` (512) caps it.
- **`requireToolApproval`** (bool | fn) — HITL approval before executing a server's tools; fn gets `toolName` / `args` / `requestContext` / `annotations` for per-call decisions (approve destructive, skip read-only).
- **Tool annotations** (`readOnlyHint` / `destructiveHint` / …) are **advisory, untrusted unless from a trusted server** — not a security boundary.

## Relevance to our design (facts, not decided)
- **`.mcp.json` = optional external tool source, not the core pipeline:** our `web_search` / `fetch_url` are custom `createTool` (SearXNG / FlareSolverr) — MCP is for extra / dev tooling (e.g. a GitHub MCP), added via `listTools()`.
- **Injection posture (ties to `guardrails.md`):** we already fetch untrusted web content; MCP adds a second injection surface — keep **`forwardInstructions` off** for untrusted servers; gate destructive MCP tools with `requireToolApproval`; treat annotations as untrusted.
- **Per-request tools:** `listToolsets()` (dynamic) suits per-request auth / multi-user (`server.md`); `listTools()` (static) for a fixed dev toolset.
- **MCP tool calls stay governed:** traced as `MCP_TOOL_CALL` spans (`tracing.md`) and pass our `beforeToolCall` hooks like any tool (`tools.md`) → quota / veto still apply.
- **Optional product surface — deep-research *as* an MCP tool:** `MCPServer` could expose our `researchWorkflow` as `run_researchWorkflow` so external agents (Cursor / Claude Desktop) trigger a research run as a tool — mounted on our D11 Hono server via `startHonoSSE()`. An **alternative interface** alongside the HTMX UI (`05 UI`), external-only; not needed for internal runs.

## Citations
Sources: [reference/tools/mcp-client](https://mastra.ai/reference/tools/mcp-client) · [reference/tools/mcp-server](https://mastra.ai/reference/tools/mcp-server) · [docs/mcp/overview](https://mastra.ai/docs/mcp/overview). Symbols: `MCPClient` (`listTools`/`listToolsets`, `requireToolApproval`, `forwardInstructions`), `MCPServer` (`startStdio`/`startSSE`/`startHonoSSE`). *(mcp-client / mcp-server fetched this session; all links present in `llms.txt`; v1.50.1.)*
