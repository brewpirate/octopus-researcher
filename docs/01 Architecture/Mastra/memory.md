# Mastra · Memory (verified, v1.50.1)

Verified facts + options; use **deferred**. `@mastra/memory` (`new Memory({ options })` on agent `memory`); **requires a storage provider**. Stable.

## Layers
- **Message history** — `resource` (stable user/entity) + `thread` (conversation/session); `lastMessages:N`. Thread owner (`resourceId`) is immutable.
- **Observational memory (OM)** (`@mastra/memory@1.1.0`; long-context compression) — an **Observer + Reflector** pair of *background agents* (extra LLM calls; default `google/gemini-2.5-flash`, configurable per role) compress raw message history into a dense observation log. `scope:'thread'` default / `'resource'` (experimental) = cross-conversation. `retrieval:{vector:true}` reuses the semantic-recall vector store + embedder. An **`Extractor` API** pulls schema-backed structured facts (Zod → follow-up structured call) into thread metadata.
- **Working memory** — persistent structured data (names / prefs / goals). `scope:'resource'` default.
- **Semantic recall** — retrieve past messages by *meaning*; **needs a vector store + embedder** (same infra as workspace vector search).
- **Multi-user threads**; **memory processors** (trim/filter on context overflow).

## Cross-agent sharing
- **Resource-scoped** (default for working memory + semantic recall): two agents with the same `resourceId` share working memory + embeddings **across threads** (e.g. researcher saves notes → writer reads them). Message history stays per-thread.
- **Thread-scoped** (default for observational): same `resource` + `thread` → share full message history.

## Supervisor isolation (confirms `orchestration.md`)
Each delegation: fresh `threadId`; `resourceId = {parentResourceId}-{agentName}` (stable → resource-scoped memory persists across delegations); subagent inherits the supervisor's `Memory` if it has none; only the delegation prompt + response are saved; `messageFilter` controls what's forwarded.

## Relevance to our design (facts, not decided)
- **Do our agents need memory?** Ours is **autonomous research runs**, not multi-turn conversation — the docs say skip memory for independent single-turn requests. Base message-history memory may be unneeded for the pipeline.
- **Cross-agent context** (Searcher → Analyzer → Synthesizer sharing gathered context) has two options: **Mastra resource-scoped memory** vs **workflow state / our run-state store (D9)**. A design choice.
- **Semantic recall** shares the **vector-store + embedder** infra with workspace vector search (`workspace.md`) — one shared cost if either is adopted; BM25/keyword avoids it.
- **Observational memory** targets **long-conversation** compression via *background agents* (extra LLM cost) — peripheral to a fire-and-forget run, **unless** cross-run learning is wanted (`scope:'resource'` + `Extractor` for stable facts across runs), which adds background-agent cost. **Working memory** similarly targets persistent user data (peripheral).

## Citations
Sources: [docs/memory/overview](https://mastra.ai/docs/memory/overview) · [reference/memory/memory-class](https://mastra.ai/reference/memory/memory-class) · [reference/memory/observational-memory](https://mastra.ai/reference/memory/observational-memory). Supervisor isolation ↔ `orchestration.md`. *(overview / observational-memory fetched this session; all links present in `llms.txt`; v1.50.1.)*
