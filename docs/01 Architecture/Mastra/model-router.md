# Mastra · Model router & gateways (verified, v1.50.1)

Verified facts + options; use **deferred**. `Agent({ model })` takes a **string** resolved by Mastra's **model router**. Stable.

## Model string convention
- **`provider/model`** — e.g. `openai/gpt-5.5`, `google/gemini-2.5-flash`, `anthropic/claude-sonnet-5`.
- **`gateway/provider/model`** — via an aggregator, e.g. `openrouter/ai21/jamba-large-1.7`.
- Router speaks the **OpenAI-compatible `/chat/completions`** endpoint → some provider-specific features may not surface.

## Gateways
Aggregators add rate-limiting / failover across providers. **OpenRouter** (`openrouter/…`) exposes 342 models. Auth: `OPENROUTER_API_KEY` (gateway key) **or** provider keys directly (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …).

## Custom gateways
`MastraModelGatewayInterface` (plain object) or `extends MastraModelGateway` — for private / enterprise deployments or custom auth. Fields: `id` (the model-string prefix), `name`, `fetchProviders()` → `{ name, models[], apiKeyEnvVar, gateway, url }`, `buildUrl()`, `getApiKey()` / `resolveAuth()`, `resolveLanguageModel({ modelId, providerId, apiKey })` → `createOpenAICompatible({ name, apiKey, baseURL, supportsStructuredOutputs })` (`@ai-sdk/openai-compatible-v5`) `.chatModel(modelId)`. Register via `new Mastra({ gateways })` or `mastra.addGateway(gw, key)`; reference as `gatewayId/provider/model` (router picks by prefix, falls back to built-in). Dev type-gen with `MASTRA_DEV=true` (GatewayRegistry hourly sync → model-id autocomplete).

## Relevance to our design (facts, not decided)
- **Matches our `provider/model` config convention:** `config.*.toml` sets per-task models as `provider/model` strings, keys by name in `.env` (`apiKeyEnv`) — the same string convention Mastra's router uses.
- **Local-first is resolved by *our* config layer, not the built-in router:** the built-in string router swaps freely only among **built-in** providers / gateways (`openai` ↔ `anthropic` ↔ `openrouter`, …). A **localhost / arbitrary OpenAI-compatible** endpoint is *not* built-in — reaching it requires constructing the model in code (`createOpenAICompatible({ baseURL }).chatModel(id)`, or a registered custom gateway). Our `config.*.toml` resolver does that construction.
- **Gateway = optional cloud fallback / specific models:** OpenRouter (or direct provider keys) is an **option** for tasks needing non-local models (e.g. the judge) or failover — not the default. One gateway key vs many provider keys is the tradeoff.
- **Our config *is* declarative gateway / provider registration:** `config.*.toml` entries (`kind:'openai-compatible'`, `baseUrl`, `apiKeyEnv`, models) drive that code — mapping to a custom gateway's `fetchProviders()` shape + `createOpenAICompatible({ baseURL })`. So **local↔cloud swap-by-config belongs to our resolver layer**; among built-in cloud providers it's a pure string change. `supportsStructuredOutputs` ties to `structured-output.md` (a model may lack tools + structured output).
- **Verify model names at runtime:** model names churn; validate via the provider registry (`scripts/provider-registry.mjs` per the mastra skill) rather than hardcoding from memory.

## Citations
Sources: [models/gateways/openrouter](https://mastra.ai/models/gateways/openrouter) · [models/gateways/custom-gateways](https://mastra.ai/models/gateways/custom-gateways) · [reference/core/mastra-model-gateway](https://mastra.ai/reference/core/mastra-model-gateway). Symbols: `MastraModelGateway` / `MastraModelGatewayInterface`, `createOpenAICompatible`. *(openrouter / custom-gateways verified by **direct fetch this session** — not in `llms.txt` summary; mastra-model-gateway in `llms.txt`; v1.50.1.)*
