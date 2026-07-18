---
paths:
  - "src/**/*.{ts,tsx}"
trigger_phrase:
  haiku: "zod schema first source of truth"
  opus: "zod schema first boundary validation"
  sonnet: "zod schema first source of truth"
---

# Zod Schemas

## Rule: Schema-First for Boundary Data

Anything that crosses a trust boundary — `process.env`, the TOML config, an LLM
or tool response, a search-provider API response — must be validated by a Zod
schema, and its TypeScript type **inferred** from that schema. Do not hand-write
a separate interface for validated data.

**Exemptions**: function option bags and internal behavior-contract types
(`ResearchLoopDeps`, `SearchProvider`, `RunResult`, `MastraModel`) may be plain
interfaces/unions — they describe behavior contracts and in-process shapes, not
validated external input.

```typescript
// WRONG — separate interface for validated data
interface Verdict {
  done: boolean
  advice: string
  reason: string
}

// CORRECT — type inferred from the schema (as lib/research-loop.ts does)
const verdictSchema = z.object({
  done: z.boolean(),
  advice: z.string().default(''),
  reason: z.string().default(''),
})
type Verdict = z.infer<typeof verdictSchema>
```

## Schema Location

There are two homes, by kind:

1. **Core research-pipeline contracts → `src/mastra/schemas/`.** The data that
   flows between pipeline steps (records, coverage, aggregation, the terminal
   `ResearchResult`, search results) lives in this central schemas folder, one
   schema + inferred type per export. New cross-step / cross-module pipeline
   contracts belong here — do NOT scatter them into whichever step first uses
   them. This is the payload set on the edges of `docs/11 Flows/Research
   Workflow.md`.
2. **Everything else stays with the boundary it owns.** Process-level config is
   `src/config-schema.ts`; workflow-step-local schemas (a step's own input /
   suspend / resume shape, the workflow state schema) stay in the step file;
   package-local schemas (e.g. `packages/langfuse-setup/src/manifest.ts`) stay
   in their package. Only PIPELINE contracts get promoted to the central folder.

In every case the TypeScript type is `z.infer`-ed from the schema and exported
alongside it. Current schemas:

- `recordSchema`/`searchResultSchema`/`coverageSchema`/`aggregationSchema`/
  `researchResultSchema` → their inferred types (`src/mastra/schemas/research.schema.ts`).
- `configSchema` → `Config` (`src/config-schema.ts`) — the validated TOML config.
- `providerSchema` (discriminated union on `kind`) → `ProviderDefinition` (`src/config-schema.ts`).
- `subjectSchema`/`synthesisSchema`/`stateSchema` — step-local to
  `src/mastra/workflows/research.workflow.ts` (workflow I/O + shared state).
- the manifest spec schemas (`connectionSpecSchema`, `evaluatorSpecSchema`, …)
  in `packages/langfuse-setup/src/manifest.ts`.

## Discriminated Unions

For **validated boundary data** with shape-per-branch, use
`z.discriminatedUnion('<tag>', [...])` rather than a hand-written type union.
(For **internal** types that never hit a schema — e.g. `LoopStopReason` — a
hand-written union is correct; see `typescript-patterns.md`.)

```typescript
const ResultSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), value: z.string() }),
  z.object({ ok: z.literal(false), error: z.string() })
])
```

## Schema Composition

```typescript
const withTimeout = openAICompatibleProviderSchema.extend({ timeoutMs: z.number() })
const withoutKey = openAICompatibleProviderSchema.omit({ apiKeyEnv: true })
const modelOnly = openAICompatibleProviderSchema.pick({ model: true })
```

## Zod 4 Syntax

This repo pins Zod 4 (`zod@^4.x`). Custom messages use the **positional string**
form, as `config-schema.ts` does throughout:

```typescript
// CORRECT — positional message (the repo's convention)
z.string().min(1, 'apiKeyEnv must name an env var (not the key)')
z.string().url('baseUrl must be a URL (e.g. http://host:8080/v1)')
```

The object form's key is `error` in Zod 4 (`z.string().min(1, { error: '…' })`);
`{ message: '…' }` also still works in 4.x (verified on 4.4.3). Prefer the
positional string for brevity.

`z.looseObject(...)` is the Zod 4 form of Zod 3's `.passthrough()` — use it for a
schema that must accept unknown keys. `.passthrough()` does not exist in Zod 4.

## Shared Field Extraction

When the same field/sub-schema appears in 2+ schemas, extract it:

```typescript
// AFTER — shared
const nonEmptyString = z.string().min(1)
```
