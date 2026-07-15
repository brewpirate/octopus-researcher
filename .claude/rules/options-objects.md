---
paths:
  - "src/**/*.{ts,tsx}"
trigger_phrase:
  haiku: "options objects over positional parameters"
  opus: "options object over positional params"
  sonnet: "options object over positional params"
---

# Options Objects Over Positional Parameters

**Prefer** a single options object when positional parameters would make a call
site unreadable or easy to get wrong. This is a strong preference (review-only),
not a hard threshold — a few required, distinctly-typed, well-ordered parameters
read fine positionally.

## Use an options object when ANY of these holds

These are the shapes where positional call sites hurt:

- **4+ parameters** — too many to track by position at the call site.
- **Optional parameters** — an options object adds them without shifting the rest
  (e.g. `runResearch(query, { runId?, signal?, profile? })`).
- **Two or more parameters of the same type** — a transposition is silent and
  still type-checks; named keys prevent it.
- **Exported / public API** — callers can't see the parameter order, and named
  keys let you add fields non-breakingly.

```typescript
// PREFER an options object — 4 params, two of them same-typed (transposable)
function numericFlag(opts: { args: ParsedArgs; key: string; fallback: number; min: number }): number { ... }
```

## Positional is fine

- **1–3 required, distinctly-typed, naturally-ordered params**, especially on an
  internal helper (e.g. `synthesizeOptions(runId, requestContext, signal)`).
- **Short callbacks** like `(completed, total) => void`.

## Why

- **Readability at call sites**: `numericFlag({ args, key: 'max-concurrent', fallback: 10, min: 1 })` is self-documenting; `numericFlag(args, 'max-concurrent', 10, 1)` requires memorizing parameter order.
- **Non-breaking extensibility**: Adding an optional field to an options object is a backwards-compatible change. Adding a positional parameter shifts existing call sites.
- **Eliminates trailing opts bags**: The two-tier pattern (`required positional + optional bag`) forces callers to reason about which tier a parameter belongs to. A flat options object removes this distinction.

## Interface Naming

Name the options interface after the function: `FunctionNameOpts`.

```typescript
export interface NumericFlagOpts {
  args: ParsedArgs
  key: string
  fallback: number
  min: number
}

export function numericFlag(opts: NumericFlagOpts): number { ... }
```

(See `runResearch(query, options)` in `src/mastra/run.ts` for the live pattern — a required positional plus an optional options bag.)

For internal (non-exported) functions, inline the object type in the signature rather than creating a named interface.

## Destructuring

Destructure at the top of the function body, not in the parameter list:

```typescript
// CORRECT
export function numericFlag(opts: NumericFlagOpts): number {
  const { args, key, fallback, min } = opts
  // ...
}

// WRONG — destructuring in parameter hides the type name
export function numericFlag({ args, key, fallback, min }: NumericFlagOpts): number {
  // ...
}
```
