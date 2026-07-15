# Mastra · Storage (verified, v1.50.1)

Verified facts + options; use **deferred**. Covers **composite storage / domain routing**, the **`default` application store** (LibSQL / Postgres — durability, memory), and **observability storage** (OLAP). Stable.

## Composite store + domain routing
`MastraCompositeStore({ default, domains })` routes storage **per domain** to different backends:
- **`default`** — primary application store. `LibSQLStore({ url })`: `url` = `file:./x.db` (dev), `libsql://….turso.io` + `authToken` (prod / remote Turso), or `:memory:` (dev; resets on restart). Backs `memory` / `workflows` (durability snapshots) / `scores` / `agents` + notifications; `init()` auto-creates the schema. (Postgres for higher volume.)
- **`domains.observability`** — a **dedicated** observability backend (traces / logs / metrics), e.g. `await new DuckDBStore().getStore('observability')`.
- **Domains:** `observability` · `memory` · `workflows` · `scores` · `agents`. A backend may implement a subset — **DuckDB = `observability` only** (must compose with LibSQL / Postgres for `memory` / `workflows` / `scores` / `agents`).

## Observability signals need OLAP
**Metrics aggregation** (`getMetricAggregate`) requires an **OLAP-capable** store; trace / log storage does **not** (see the LibSQL note below):
- **DuckDB** (`@mastra/duckdb`) — recommended local dev; **`observability` domain only**; embedded / file-based (`:memory:` for tests). **Dev-only** — breaks on ephemeral filesystems (Railway / Fly / Render / serverless).
- **ClickHouse** — recommended production (observability traffic is write-heavy).
- **Mastra platform** (`MastraPlatformExporter`) — hosted; no backend to manage.

LibSQL / Postgres **can** store traces / logs — LibSQL uses the `realtime` strategy (immediate; ideal for local-dev debugging) — but they lack **OLAP metrics aggregation**. For metrics, route the `observability` domain to DuckDB (dev; `event-sourced` batching) / ClickHouse (prod) via composite storage. Exporters on `new Observability({ configs })`: `MastraStorageExporter` (own) vs `MastraPlatformExporter` (hosted).

## Relevance to our design (facts, not decided)
- **CostGuard depends on this:** `CostGuardProcessor`'s `getMetricAggregate` (`guardrails.md`) needs an **OLAP observability store** (DuckDB / ClickHouse) = real infra. Reinforces the **deterministic `result.usage` accounting** (`processors.md`) for a hard budget cap — it needs **no OLAP store**.
- **We chose Langfuse (D2) as the dev trace-sink + our own run-state store (D9).** Mastra's native observability storage (DuckDB / ClickHouse + `MastraStorageExporter`) is an **alternative** we're not using for traces. Avoiding native metrics / CostGuard lets us **avoid the OLAP store entirely** — and if we ever want native trace visibility in Studio for local debugging, the LibSQL `default` (via the `realtime` strategy) serves that with **no DuckDB**.
- **The `default` store = durability's persistent backend:** durable agents / workflow snapshots require LibSQL(file) / Turso / Postgres (`durability-and-run-state.md`); that's the composite `default`, kept separate from observability.
- **Built-in notifications store:** `LibSQLStore` manages a `mastra_notifications` table (inbox records + delivery metadata), exposed via `getStore('notifications')`. Maps to the product-UI **notify-on-completion** feature (`05 UI/Product UI.md`, D3) — a native option vs rolling our own.
- **Local-first vector store option:** both `@mastra/duckdb` and `@mastra/libsql` ship **embedded vector stores** (DuckDB Vector / LibSQL Vector — same packages, separate APIs) for the semantic-recall + workspace-vector infra (`memory.md`, `workspace.md`), avoiding an external service (e.g. Pinecone). Strengthens the local-first posture if we adopt vector search.

## Citations
Sources: [docs/observability/storage](https://mastra.ai/docs/observability/storage) · [reference/storage/libsql](https://mastra.ai/reference/storage/libsql) · [reference/storage/duckdb](https://mastra.ai/reference/storage/duckdb) · [reference/vectors/libsql](https://mastra.ai/reference/vectors/libsql) · [reference/vectors/duckdb](https://mastra.ai/reference/vectors/duckdb). Symbols: `MastraCompositeStore`, `LibSQLStore`, `DuckDBStore`, `ClickHouse`, `MastraStorageExporter`, `Observability`. *(Verified vs `llms.txt`; v1.50.1.)*
