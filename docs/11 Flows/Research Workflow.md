# 11 · Flows · Research Workflow (as built)

The **control layer** of the research system: the code-owned pipeline that turns a
subject into a terminal `ResearchResult`. Companion to `01 Architecture` (shape) and
`02 Workflows` (design intent); this doc is the *as-built* data + control flow, with
receipts. Claims are tagged `PROVEN` (verified this session, receipt cited),
`ACCEPTED-BET` (chosen, unproven), or `OPEN`.

**Through-line: code the flow, agents navigate.** The pipeline *shape* is code
(`createWorkflow` / `createStep`), never model discretion — the v1 lesson was an
agent-optional aggregate step that got called 0×. The loop is hard-capped. Retrieval
is a swappable PORT; only the synthesis prose is model-authored. Source of every claim
below: `src/mastra/workflows/research.workflow.ts`.

## Control flow — what runs, in order

Four steps, wired by the Mastra workflow builder (`.then` / `.dountil`). The research
pass repeats under a code predicate; everything else is linear.

```mermaid
flowchart TB
  IN["subject: { subject: string }<br/>(subjectSchema)"] --> PLAN
  subgraph WF["researchWorkflow — createWorkflow (id: research)"]
    PLAN["plan<br/>mint run-state, zero coverage"]
    LOOP{{"dountil predicate<br/>iterationCount ≥ MAX_ITERATIONS (3)<br/>OR state.done"}}
    PASS["research-pass<br/>search + fetch ≤2 new sources"]
    AGG["aggregate-gate<br/>code-gated distinct count"]
    SYN["synthesize<br/>assemble terminal result"]
    PLAN --> PASS
    PASS --> LOOP
    LOOP -->|"not done, cap not hit"| PASS
    LOOP -->|"done or cap hit"| AGG
    AGG --> SYN
  end
  SYN --> OUT["ResearchResult<br/>(researchResultSchema)"]
```

*The loop is `dountil`: `research-pass` runs at least once, then repeats until the
predicate is true. The hard cap (`MAX_ITERATIONS = 3`) is the outer safety net; the
`state.done` signal is the normal exit. `PROVEN` — `.then(planStep).dountil(researchPassStep, …).then(aggregateGateStep).then(synthesizeStep).commit()`
(`research.workflow.ts:335-343`).*

## Data flow — the shared run-state

Every step reads and writes one shared `stateSchema` object (Mastra `setState` /
`state`). The step input/output payload is only ever `{ subject }`; the real data
travels in state. This is deliberate: the loop body must accumulate across iterations.

```mermaid
flowchart LR
  subgraph STATE["run-state (stateSchema) — shared across steps + loop iterations"]
    RECS["records: ResearchRecord[]"]
    COV["coverage: { searches, fetches, distinctSources }"]
    DONE["done · stopReason · iterations"]
    AGGST["aggregation? · aggregationFailed?"]
  end
  PLAN["plan"] -->|"init to empty/zero"| STATE
  PASS["research-pass"] -->|"append fetched records,<br/>bump coverage, set done/stopReason"| STATE
  AGG["aggregate-gate"] -->|"set aggregation OR aggregationFailed"| STATE
  STATE -->|"read all fields"| SYN["synthesize"]
  SYN --> RESULT["ResearchResult"]
```

Payload schemas (`ResearchRecord`, `Coverage`, `Aggregation`, `ResearchResult`) are the
central pipeline contracts in `src/mastra/schemas/research.schema.ts`. `PROVEN` —
`stateSchema` at `research.workflow.ts:55-67`; the terminal shape is
`researchResultSchema` (`research.schema.ts`).

### Per-step data handling (receipts)

| Step | Reads | Writes to state | Key data rule |
|---|---|---|---|
| `plan` | `inputData.subject` | zeroed `records`/`coverage`/`done`/`stopReason`/`iterations` | Fresh run identity; no leakage across runs (`:75-84`). |
| `research-pass` | `state.records`, injected provider | appends ≤2 **new** records, bumps `coverage`, sets `done`+`stopReason` | Skips already-seen URLs (`seenUrls`), fail-loud-but-resilient fetch (a bad source is skipped, never aborts) (`:110-124`). |
| `aggregate-gate` | `state.records` | `aggregation` OR `aggregationFailed` | Fires ONLY for count-shaped subjects with tabular rows; counts **distinct whole rows** (name-collision-safe); no shared key column ⇒ refuse, don't fabricate (`:164-229`). |
| `synthesize` | full state, `mastra` agent | — (produces the return value) | Precedence: empty→`none`; code count→`answered`; key-failure→`partial`; no model ctx→`partial`; model honest-negative→`none` (`:239-326`). |

## Termination — how the loop stops

Two independent stop signals, checked by the `dountil` predicate after each pass:

```mermaid
flowchart TB
  PASS["research-pass completes"] --> D{"distinctSources ≥ 2 ?"}
  D -->|yes| MET["done = true<br/>stopReason = 'coverage-met'"]
  D -->|no| P{"fetched 0 new this pass ?"}
  P -->|yes| NOP["done = true<br/>stopReason = 'no-progress'"]
  P -->|no| CONT["done = false → loop again"]
  MET --> PRED{{"predicate:<br/>iterationCount ≥ 3 OR state.done"}}
  NOP --> PRED
  CONT --> PRED
  PRED -->|true| EXIT["exit loop → aggregate-gate"]
  PRED -->|false| PASS
```

*`no-progress` (a source that only re-returns seen pages) is a first-class stop, not a
hang. The hard cap guarantees the loop is bounded regardless of provider behavior.
`PROVEN` — `research.workflow.test.ts` asserts the cap is never exceeded in any fixture
mode and that `no-progress` degrades to an honest-negative (24 tests pass,
`npm run check:all` this session).*

## Boundaries — what is ours vs. injected

- **Retrieval** is a PORT (`src/mastra/tools/retrieval.ts`), injected per-run via
  `requestContext.get('retrievalProvider')` with a boot-default fallback — no mutable
  module global shared across runs/tests. See `Retrieval.md`.
- **Synthesis** is the one model-authored edge: the `synthesizer` agent generates
  structured output against `synthesisSchema` (the `answered` boolean is what makes the
  honest-negative signal reachable). Skipped cleanly when there is no Mastra context
  (unit tests) — a structured `partial`, never a fabrication (`:284-292`).
- **Aggregation** is pure code (the v1 marquee fix): the model never decides *whether*
  to count.

## Invariants this flow guarantees (and where they are checked)

The flow is designed so the eval invariants (`src/eval/invariants.ts`, principles #7/#8)
hold structurally — see `docs/10 Evaluation/Eval Pipeline.md`:

- No silent empty: zero records ⇒ `outcome: 'none'` with an explicit honest-negative
  summary (`:256-262`).
- Citation integrity: only fetched records enter `records`; the synthesizer is told to
  cite only provided URLs.
- Count-shape must aggregate: a count-shaped subject with tabular records cannot reach
  `answered` without a code-computed count (`:170`, `:274-282`).
- No silent hang: every pass sets a `stopReason`.

## Open / follow-ups
- `OPEN` — the agent-driven Searcher and the proven v1 KEEP retrieval adapter are not
  yet wired; `research-pass` currently drives the port directly. Seams are in place
  (`research.workflow.ts:22-24`).
- `ACCEPTED-BET` — `MAX_ITERATIONS = 3` and the `distinctSources ≥ 2` coverage bar are
  unproven defaults; calibrate against the eval ladder.
