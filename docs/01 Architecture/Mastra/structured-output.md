# Mastra · Structured Output (verified, v1.50.1)

Verified facts + options. **Stable** (no beta flag).

## Mechanism
`generate`/`stream` with `structuredOutput: { schema }` → `response.object` (streaming: `stream.object`; `object-result` chunk in `fullStream`). Schema via **Standard Schema** (Zod / Valibot / ArkType) or raw JSON Schema. **Zod recommended** (TS inference + runtime validation) — matches our stack (Zod v4).

## Options
- **Structuring agent:** pass a `model` to `structuredOutput` → a *second* LLM turns the main agent's text into the object (2 LLM calls; +latency/cost; better for complex structuring). `useAgent:true` gives that model read-only conversation memory.
- **Tools + structured output — model limitation:** some models can't use both in one call (provider API limit, not Mastra). Default path is the provider's `response_format` json-schema; the fallback (1) `jsonPromptInjection:true` puts the schema into the prompt — **less reliable; v1's extraction-reliability risk resurfaces on weak *local* models**. Other workarounds: (2) a separate structuring `model`, (3) `prepareStep` (tools, then structure, in separate steps). *(Gemini 2.5 with tools requires `jsonPromptInjection`.)*

## Relevance to our design (facts, not decided)
- Our structured artifacts — **Records** (`ResultRecord`), **aggregations** (`AggregationResult`), the **triage routing decision**, **report templates** (`06 Features/Report Types`) — map to `structuredOutput` + Zod schemas.
- **Constraint:** an agent that both **calls tools AND returns structured output** may hit the model limit above — **the Analyzer's exact case** (search/fetch tools + `Records` schema) → one of the workarounds, or split it via a workflow step (`code-gating.md`: `createStep(agent, { structuredOutput })`).
- The **structuring-agent** option ties to per-role model choice (the model-class fork is **H5**) — a cheaper model can do the structuring pass.

## Citations
Sources: [docs/agents/structured-output](https://mastra.ai/docs/agents/structured-output) · [reference/agents/generate](https://mastra.ai/reference/agents/generate) (`structuredOutput`). *(Links verified in `llms.txt`; v1.50.1.)*
