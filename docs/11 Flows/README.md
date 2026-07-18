# 11 · Flows — data handling & flow diagrams (as built)

This section is the **diagram-first map of how data actually moves** through the
running system — one doc per subsystem, each showing *which system handles what* and
*what data rides each edge*, with `file.ts:line` receipts. It complements the design
sections (`01 Architecture`, `02 Workflows`) which say what the system *should* be;
these docs say what the code *is*, today.

**How to read a flow doc.** Every claim is tagged `PROVEN` (verified against the code
this session, receipt cited), `ACCEPTED-BET` (chosen but unproven), or `OPEN` (a seam,
not yet built). A diagram that disagrees with the code is a bug in the diagram — the PR
reviewer checks flow docs + diagrams for drift on any change that touches a depicted
subsystem (see `.github/workflows/ci.yml`, review step 5).

## The system at a glance — who handles what

```mermaid
flowchart TB
  subgraph BOOT["Boot (src/mastra/index.ts)"]
    CFG["Configuration<br/>TOML -> validate -> resolve"]
    MASTRA["Mastra instance<br/>workflow · agent · server · storage · observability"]
    CFG --> MASTRA
  end
  subgraph RUNTIME["Runtime — the research pipeline"]
    WF["Research workflow<br/>plan -> loop -> aggregate -> synthesize"]
    PORT["Retrieval PORT<br/>search / fetch"]
    EXT["External retrieval<br/>Tavily / SearXNG (or fixture)"]
    WF -->|"query"| PORT --> EXT
    EXT -->|"SearchResult[] / ResearchRecord"| WF
    WF -->|"ResearchResult"| OUT["terminal result"]
  end
  subgraph OBS["Observability"]
    TRACE["Mastra spans -> LangfuseExporter<br/>(dev-only, env-gated)"]
  end
  subgraph EVALSYS["Evaluation + review"]
    HARNESS["eval harness<br/>run workflow + score"]
    DASH["/bench dashboard<br/>read Langfuse · fire harness"]
  end
  LF["Langfuse (self-hosted)<br/>traces · datasets · scores · judges"]

  MASTRA --> WF
  MASTRA --> TRACE
  WF -.->|"spans"| TRACE --> LF
  HARNESS -->|"runWorkflow(subject)"| WF
  HARNESS -->|"traces + deterministic scores"| LF
  DASH -->|"read runs/scores"| LF
  DASH -->|"spawn"| HARNESS
```

*Boundaries: everything in BOOT/RUNTIME/OBS/EVALSYS is ours; Langfuse and the external
retrieval providers are rented. The workflow is run in exactly two places — the live
Mastra server and the eval harness — never by Langfuse.*

## The flows

| Doc | Covers | Primary source |
|---|---|---|
| [Research Workflow.md](<Research Workflow.md>) | The code-owned pipeline: plan → `dountil` research loop → aggregate gate → synthesize; shared run-state; termination. | `src/mastra/workflows/research.workflow.ts` |
| [Retrieval.md](<Retrieval.md>) | The retrieval PORT/adapter; boot-default vs. per-run injection; `query → search → fetch` data shapes; fixture modes. | `src/mastra/tools/retrieval*.ts` |
| [Configuration.md](<Configuration.md>) | TOML load (defaults + local) → merge → Zod validate → resolve; provider chains; secret handling by env-var NAME. | `src/config.ts`, `src/config-schema.ts` |
| [Observability.md](<Observability.md>) | App-time tracing: Mastra spans → `LangfuseExporter`, env gating, `researchRunId` correlation, sensitive-data redaction. | `src/mastra/index.ts` |
| [Benchmark Dashboard.md](<Benchmark Dashboard.md>) | The `/bench` dev dashboard: route map, the `traceId` score join, and the run-trigger spawn. | `src/mastra/server/benchmark-site.ts` |

## Related flows documented elsewhere
- **Evaluation pipeline** (harness → deterministic scorers → Langfuse judges): the
  measurement system that *runs* the research workflow lives in
  [`docs/10 Evaluation/Eval Pipeline.md`](<../10 Evaluation/Eval Pipeline.md>). It is the
  original exemplar these docs follow.
- **Langfuse provisioning-as-code** (connection, evaluators, rules, datasets declared in
  `src/eval/langfuse.manifest.ts`, reconciled by `packages/langfuse-setup`): see the same
  Eval Pipeline doc's *Provisioning* section and Decisions **D12–D15**.

## The generated API reference (TypeDoc)
`npm run docs` renders the source's own doc-comments to `docs/api/` (git-ignored). Core
modules carry `@see` links back to the flow doc that diagrams them, so the API reference
and these flows stay cross-navigable. TypeDoc runs on the pinned classic TypeScript
compiler — see `.npmrc` for why.
