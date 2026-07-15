# Mastra · Workspace & Search (verified, v1.50.1)

Verified facts + options; use is **deferred**. Search added `@mastra/core@1.1.0` — **stable** (no beta flag).

## Workspace (the agent file store)
`Workspace` (`@mastra/core/workspace`) wraps a filesystem the agent reads/writes — e.g. `new Workspace({ filesystem: new LocalFilesystem({ basePath: './workspace' }) })`. The broader subsystem also has **sandbox** ([reference/workspace/sandbox](https://mastra.ai/reference/workspace/sandbox)) + **process-manager** ([reference/workspace/process-manager](https://mastra.ai/reference/workspace/process-manager)) providers. Maps to v1's run-isolated workspace pattern: where fetched pages live and the analyzer reads them.

## Search — find-in-gathered-content (3 modes)
Agents can **search indexed workspace files** instead of reading every one. Two phases: **index**, then **query**.
- **BM25** (`bm25: true`, opt `{ k1, b }`) — keyword/term-frequency; **zero external deps** (local-first friendly); best for exact terms/code.
- **Vector** (`vectorStore` + `embedder`) — semantic; **needs an external vector store** (Pinecone…) + an embedder (embeddings API). Supports **batch embedding** (`Object.assign(fn, { batch: true, maxBatchSize })`).
- **Hybrid** (both configured) — combines; `vectorWeight` (0 = BM25 … 1 = vector).

## Indexing
- **Manual:** `workspace.index(path, content, { metadata? })` — id = path; also for non-file content.
- **Auto:** `autoIndexPaths: ['docs', 'support/**/*.md']` — indexed on `workspace.init()`.

## Query
`workspace.search(query, { topK=5, mode?, minScore?, vectorWeight? })` → `SearchResult[]` = `{ id, content, score (0–1), lineRange?, metadata?, scoreDetails? }`. `mode` defaults to the best available for the config.

## Agent tools
Configuring search gives agents **search + index tools** automatically (workspace class reference).

## Relevance to our design (facts, not decided)
- The workspace is a candidate home for the **gathered-files store** (fetch → workspace; analyzer / synthesizer read from it) — the run-isolated-workspace pattern carried from v1.
- **Search = RAG over the *fetched* corpus** (find-in-gathered) — a **different job from D6's web-search** (SearXNG = find sources on the web; workspace search = find within what's already gathered). Complement, not overlap. The analyzer/synthesizer *could* use it instead of read-every-file (bears on v1's over-reading) — a `02 Workflows` choice.
- Mode tradeoff: **BM25 = local-first, no deps; vector/hybrid = external vector store (Pinecone…) + embedder** — the **same infra semantic-recall Memory needs**, so a shared cost if either vector-search or semantic-memory is adopted.

## Citations
Sources: [docs/workspace/search](https://mastra.ai/docs/workspace/search) · [docs/workspace/overview](https://mastra.ai/docs/workspace/overview) · [reference/workspace/workspace-class](https://mastra.ai/reference/workspace/workspace-class) · [reference/workspace/local-filesystem](https://mastra.ai/reference/workspace/local-filesystem). *(Links verified in `llms.txt`; v1.50.1.)*
