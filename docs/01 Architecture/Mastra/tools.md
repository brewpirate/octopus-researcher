# Mastra · Tools (verified, v1.50.1)

Verified facts + options; use **deferred**. `createTool` (`@mastra/core/tools`); attach via `tools:{}` on `Agent`. Schemas via Standard JSON Schema (Zod / Valibot / ArkType). Stable.

## Defining tools
`createTool({ id, description, inputSchema, outputSchema?, execute })` — schemas via Standard JSON Schema (Zod / Valibot / ArkType). Options: **`strict`** (force schema-matching arg generation on supporting adapters), `requestContextSchema` (validate context before `execute`), `requireApproval` + `suspendSchema` / `resumeSchema` (per-tool HITL), `providerOptions`, `inputExamples`, `background` (run while the conversation continues), `mcp.annotations`. **`execute(input, context)`** — `context` carries `requestContext`, **`abortSignal`** (cancel), `agent` / `workflow` (`state` / `suspend`) / `mcp`, and **`observe`** (record child spans + structured logs; no-op without tracing). Dev-test: `npx mastra api tool execute <id> '{…}'` (`--schema` for input shape).

## Tool sources (all go through the same hooks)
- **Assigned** (`tools:{}`), **memory tools**, **toolsets**, **client tools** (`clientTools`), **workspace tools** (`workspace.md`), and **remote MCP servers** (MCP overview — separate).
- **Agents as tools:** `agents:{ writer }` → tool `agent-<key>` (needs subagent `description`) = the **supervisor delegation** mechanism (`orchestration.md`).
- **Workflows as tools:** `workflows:{ researchWorkflow }` → tool `workflow-<key>` (uses the workflow's in/out schema + `description`).

## Tool-call hooks (before / after every call)
`hooks:{ beforeToolCall, afterToolCall }` (agent-level, or per-`generate`/`stream`; per-exec overrides agent-level). Apply to **all** tool sources.
- **`beforeToolCall({ toolName, input, … })`** → return **`{ proceed:false, output }`** to **skip the call** (agent gets `output`). The veto.
- **`afterToolCall({ toolName, output, error })`** → runs on success or failure; on throw, `error` is **re-thrown after the hook** (fail-loud).

## Model vs UI payload shaping
- **`toModelOutput(output)`** → shape the model-facing result (smaller / multimodal) while the app keeps the full tool result. Context-window control.
- **`transform`** → shape input / output / errors / approval / suspension for **`display` / `transcript`** (UI / user-visible) targets. Separate from `toModelOutput`. **No raw fallback if `transform` fails** (won't leak raw).

## Built-in: plan approval (`submitPlanTool`)
`submitPlanTool` (`@mastra/core/tools`) — agent writes a plan to a markdown file, passes the `path`; the tool **`suspend({ path })`** (native tool-suspension / HITL) → emits `tool-call-suspended` → host reads the file, shows the user, then `agent.resumeStream({ action:'approved'|'rejected', feedback? })`. Approved → proceed; rejected + feedback → revise & resubmit. Under AgentController, approval auto-switches **planning → execution** mode (`agent-controller.md`). Outside an agent run → readable fallback string.

## Built-in: task tracking (`task_*`)
`taskWriteTool` / `taskUpdateTool` / `taskCompleteTool` / `taskCheckTool` (`@mastra/core/tools`; bundle via `TaskSignalProvider`) — an **agent-managed** task list (id / content / status / activeForm; one `in_progress` at a time). Persisted in the thread-scoped `threadState` domain + projected onto the **state-signal** lane (survives OM truncation). **Requires a memory-backed thread** (`threadId` + `resourceId`). `task_check` → `{ total, completed, incomplete, allCompleted, … }`.

## First-party search package (`@mastra/tavily`)
`@mastra/tavily` wraps the hosted Tavily API as `createTool` tools (Zod schemas; `TAVILY_API_KEY`): **`tavilySearch`** (`query`, `searchDepth`, `maxResults`, `includeAnswer` AI summary, `includeRawContent`, `include`/`excludeDomains`, `timeRange`; results carry a relevance `score`), **`tavilyExtract`** (1-20 URLs → rawContent, query-rerank), **`tavilyCrawl`** (site crawl, depth / breadth / path filters), **`tavilyMap`** (discover URLs / structure, no content). `createTavilyTools({ apiKey })` bundles all four.

## First-party RAG package (`@mastra/rag`)
`createVectorQueryTool({ vectorStoreName, indexName, model })` — agent-facing **semantic search over a vector store**. Embeddings via `ModelRouterEmbeddingModel('openai/text-embedding-3-small')` (router → local-first possible). Backends: Pinecone / pgVector / Chroma / Milvus + **LibSQL / DuckDB Vector** (local, `storage.md`). `enableFilter` (agent builds metadata filters from NL), `reranker` (LLM rerank; semantic / vector / position weights, `topK`), `databaseConfig` (per-backend tuning). Returns `relevantContext` (combined text) + `sources[]` (`{ id, score, document, metadata }`); ~10 results default.
`createDocumentChunkerTool({ doc: MDocument({ text, metadata }), params:{ strategy:'recursive', size:512, overlap:50, separator } })` → `{ chunks }` — the **chunking** pre-step; pairs with `createVectorQueryTool` (chunk → embed → index → query).

## Relevance to our design (facts, not decided)
- **`beforeToolCall {proceed:false}` = the pre-execution tool veto:** the mechanism a code-enforced quota / anti-loop gate would use — stops a tool before it runs, without the model's say. **(That restraint is on trial — `10 Evaluation`; not assumed.)**
- **`createTool` = our tool set:** `web_search` / `fetch_url` / `think` / `aggregate_records`, Zod schemas (`04 Tools`).
- **Agents / workflows-as-tools = our tier delegation (`orchestration.md`):** Searcher → Analyzer and the research workflow surface as `agent-` / `workflow-` tools under the hood.
- **`toModelOutput` = context isolation:** fetch returns big pages → send the model a summary, keep the full text in records (`aggregate_records`) / run-state (D9). `transform` = safe UI / SSE display shapes (D3 / D8), fail-loud.
- **`npx mastra api tool execute`** → dev-inspect for tools (with the trace CLI, D1).
- **Plan-gate HITL is optional (we're autonomous):** `submitPlanTool` / tool-suspension is the native **pre-run plan-review** primitive — but our runs are **fire-and-forget** (single-user-durable, notify-on-completion, `05 UI`), so no default plan approval. It's the mechanism *if* we add an "approve the research plan before spending budget" checkpoint (suspend / resume ties to `durability-and-run-state.md`).
- **Task tools invert the code-owns-flow model — we don't use them:** they let the *agent* drive its own to-do list; our flow is **code-owned** (the workflow `dountil` loop), and progress is **code-written run-progress (D9)**, not an agent task list. `task_check.allCompleted` as a loop-gate would hand termination to the model — the opposite of a code-owned hard cap (the `10 Evaluation` safety floor).
- **Tavily = optional *cloud* search / extract provider (vs local-first):** a drop-in `createTool` alternative / fallback behind our search-provider rotation — but a paid external API, against the **local-first SearXNG + FlareSolverr** default (D6). It adds **crawl / map + AI-answer + query-rerank** our current `web_search` / `fetch_url` lack — a capability tradeoff, not the default.
- **`createTool` context fits our spine:** tools read **`requestContext`** (runId / tier — set in `server.md` middleware), honor **`abortSignal`** on run-cancel (`durability-and-run-state.md`), and use **`observe`** to emit per-call child spans / logs (`tracing.md`). **`requestContextSchema`** validates required context (fail-loud on missing runId); **`strict`** tightens arg generation → fewer malformed / junk tool calls (an anti-loop lever, on trial).
- **Vector RAG = semantic search over gathered content (option, not default):** the full path is **chunk (`createDocumentChunkerTool`) → embed → index → query (`createVectorQueryTool`)** — the semantic counterpart to workspace **BM25** search (`workspace.md`), sharing the **vector-store + embedder** infra with semantic recall (`memory.md`). Local-first via **LibSQL / DuckDB Vector** + a local embedding model — but adds **embedding cost + an index**. We gather **fresh per run** (not a standing knowledge base), so read-records / BM25 is the default; the RAG path fits only if we index the corpus for semantic retrieval / rerank.

## Citations
Sources: [docs/agents/using-tools](https://mastra.ai/docs/agents/using-tools) · reference/tools — [create-tool](https://mastra.ai/reference/tools/create-tool) / [submit-plan-tool](https://mastra.ai/reference/tools/submit-plan-tool) / [task-tools](https://mastra.ai/reference/tools/task-tools) / [tavily](https://mastra.ai/reference/tools/tavily) / [vector-query-tool](https://mastra.ai/reference/tools/vector-query-tool) / [document-chunker-tool](https://mastra.ai/reference/tools/document-chunker-tool). Symbols: `createTool`, `@mastra/rag` (`MDocument`), `@mastra/tavily`, `mastra api tool execute`. *(Links verified in `llms.txt`; v1.50.1.)*
