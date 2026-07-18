---
paths:
  - "src/**/*.{ts,tsx}"
trigger_phrase:
  haiku: "typescript safety patterns enforced"
  opus: "strict typescript type safety rules"
  sonnet: "strict typescript safety enforcement rules"
---

# TypeScript Patterns

## Enforcement

All of the below run via `npm run check:all` (see `scripts/gate.ts`).

- `tsc --noEmit` strict (TypeScript 6.0.0-beta — pinned for TypeDoc compat, see
  `.npmrc`; upgrade to 7 later) — no implicit any, strict null checks
- `biome:useExhaustiveSwitchCases` — discriminated-union switch coverage
- `biome:noTsIgnore` (error) — bans `@ts-ignore`; use `@ts-expect-error` with a reason
- `biome:useExplicitType` (error) — explicit return types on functions, explicit types on variable declarations
- `biome:noExplicitAny` (error) — bans `any`; model the type or use `unknown`
- `biome:noNonNullAssertion` (error) — bans `x!`; narrow explicitly (`x != null`) instead
- `biome:noEmptyBlockStatements` (error) — no empty blocks (silent-failure guard, e.g. empty `catch`)
- `biome:noFloatingPromises` (error) — every promise awaited or handled
- `.biome-plugins/naming.grit` — verbose names / no abbreviations (see `naming-and-style.md`)
- review-only — `??` over `||`, `readonly` params, `as const` / `satisfies` usage

## No `any` Type

Use `unknown` with Zod validation or type guards.

```typescript
// WRONG
function processData(data: any) { return data.value }

// WRONG — unsafe cast
function readVerdict(data: unknown) { return (data as Verdict).advice }

// CORRECT — Zod validation
function readVerdict(data: unknown): Verdict {
  return verdictSchema.parse(data)
}

// CORRECT — type guard
function isVerdict(data: unknown): data is Verdict {
  return verdictSchema.safeParse(data).success
}
```

## No `@ts-ignore` — Use `@ts-expect-error` with Justification

```typescript
// WRONG
// @ts-ignore
const parsed = someUntypedApi()

// CORRECT — with explanation (third-party lib ships no types for this path)
// @ts-expect-error — <lib> lacks a type declaration for this entry; see <issue>
import thing from 'some-untyped-lib'
```

(`@ts-ignore` also fails the gate — `biome:noTsIgnore` is an error.)

## Explicit Return Types on Exported Functions

```typescript
// WRONG
export function resolveModelChain(task: Task) { ... }

// CORRECT
export function resolveModelChain(task: Task): MastraModel | ModelWithRetries[] { ... }
```

## `as const` for Constants

Preserves literal types and enables type derivation from values:

```typescript
const STOP_REASONS = ['end_turn', 'max_tokens', 'tool_use'] as const
type StopReason = typeof STOP_REASONS[number]

const SOURCE_TYPES = {
  IDE: 'ide',
  CLI: 'cli',
} as const
```

## `satisfies` for Type Checking Without Widening

```typescript
// Validates shape while preserving literal types
const SEVERITY_COLORS = {
  ok: 'status-green',
  warn: 'status-amber',
  alert: 'status-red',
} as const satisfies Record<string, string>

SEVERITY_COLORS.ok  // type: 'status-green' (not string)
```

## Nullish Coalescing `??` Over Falsy `||`

```typescript
// WRONG — catches 0 and ''
const port = process.env.PORT || 8765

// CORRECT — only catches null/undefined
const port = process.env.PORT ?? 8765
```

**Exception**: `|| 0` is correct when guarding against `NaN` (e.g., `parseInt(value) || 0`).

## Discriminated Unions via Zod

Prefer `z.discriminatedUnion()` over hand-written type unions. See `zod-schemas.md`.

## `readonly` for Function Parameters

Prevent accidental mutation of arrays passed to functions:

```typescript
function orderProviders(providers: readonly SearchProvider[]): SearchProvider[] {
  return [...providers]
}
```

## Type Predicates for Runtime Narrowing

```typescript
function isError(value: unknown): value is Error {
  return value instanceof Error
}
```

## Exhaustive Switch with `never`

Use when switching on a union type to get compile-time exhaustiveness checking:

```typescript
function severityLabel(s: 'ok' | 'warn' | 'alert'): string {
  switch (s) {
    case 'ok': return 'Healthy'
    case 'warn': return 'Warning'
    case 'alert': return 'Critical'
    default: {
      const _exhaustive: never = s
      throw new Error(`Unhandled severity: ${_exhaustive}`)
    }
  }
}
```

## Constructing invalid input in tests

Tests that exercise a rejection path need a value the types forbid. Do NOT reach
for `as any` or `@ts-expect-error` (see `agent-discipline-ts.md` — no suppression
in tests). Use a narrow typed cast to a permissive shape instead, exactly as the
config-schema tests do:

```typescript
// CORRECT — a typed cast to a permissive shape, not `any`
const raw = validConfig()
;(raw.providers as Record<string, unknown>).anthropic = { kind: 'router' }
assert.throws(() => parseConfig(raw, 'test'), /provider/)
```
