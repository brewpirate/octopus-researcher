---
trigger_phrase:
  haiku: "typescript naming style conventions"
  opus: "typescript verbose naming readability conventions"
  sonnet: "verbose naming style rules"
---

# Naming and Style


## Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Files (.ts) | kebab-case | `research-loop.ts` |
| Files (.tsx) | PascalCase | `ConfigPanel.tsx` (React convention; no `.tsx` here yet) |
| Classes | PascalCase | `Workspace` |
| Functions | camelCase | `resolveModelChain` |
| Constants | SCREAMING_SNAKE | `MAX_RESEARCH_ITERATIONS` |
| Interfaces | PascalCase (no I prefix) | `SearchResult`, not `ISearchResult` |
| Types | PascalCase | `Verdict` |
| Zod schemas | camelCase + `Schema` suffix | `configSchema`, `verdictSchema` |

## Verbose Names — No Abbreviations

Always use full, descriptive names. Never abbreviate.

```typescript
// WRONG — abbreviations and shorthand
const cfg = loadConfig()
const ctx = getContext()
const req = context.req
const res = await fetch(url)
const msg = 'Operation failed'
const cb = (error) => {}
const idx = items.indexOf(target)
const el = document.querySelector('.modal')
const evt = new CustomEvent('change')
const btn = document.querySelector('button')
const auth = getAuthState()

// CORRECT — full descriptive names
const config = loadConfig()
const context = getContext()
const request = context.req
const response = await fetch(url)
const message = 'Operation failed'
const handleError = (error) => {}
const index = items.indexOf(target)
const element = document.querySelector('.modal')
const event = new CustomEvent('change')
const button = document.querySelector('button')
const authentication = getAuthState()
```

### Self-Documenting Variables

```typescript
// WRONG
const cnt = issues.filter(issue => issue.state === 'NEW').length
const d = new Date()

// CORRECT
const newIssueCount = issues.filter(issue => issue.state === 'NEW').length
const createdAt = new Date()
```

### Function Names: Action + Subject

```typescript
// WRONG — vague or generic
function getItem(id: string) { ... }
function handle(data: unknown) { ... }
function process(input: unknown) { ... }

// CORRECT — specific action + subject
function fetchUrlAsMarkdown(url: string) { ... }
function parseVerdict(text: string) { ... }
function resolveModelChain(task: Task) { ... }
```

### Boolean Naming: `is/has/should/can` Prefix

```typescript
// WRONG
const locked = checkLock(runId)
const children = node.children.length > 0
const retry = attemptCount < maxRetries

// CORRECT
const isLocked = checkLock(runId)
const hasChildren = node.children.length > 0
const shouldRetry = attemptCount < maxRetries
```

### Loop and Callback Variables: Name the Element

Gated by `.biome-plugins/naming.grit` info tier — flags iteration
callbacks (`.map` / `.filter` / `.find` / `.forEach` / `.some` /
`.every` / `.flatMap` / `.reduce`-element) and `for (let|const X …)`
loops whose variable is generic (`index`, `count`, `value`, `result`,
`data`, `item`, `entry`, `text`, `name`, `id`, `obj`, `arr`).

```typescript
// WRONG — single-char or generic names
sources.filter(x => x.url.length > 0)
for (const i of items) { ... }
entries.map(entry => entry.timestamp)
providers.map(item => item.id)

// CORRECT — named for what the collection iterates
sources.filter(source => source.url.length > 0)
for (const provider of providers) { ... }
entries.map(dirEntry => dirEntry.timestamp)
providers.map(provider => provider.id)
```

**Secondary benefit — scope hygiene.** Generic iteration names
(`name`, `id`, `value`) collide more easily with outer-scope
identifiers than specific ones (`themeName`, `sessionId`,
`payloadEntry`); when both bindings share a name, both versions
type-check and the shadow is invisible at review. The mechanical
rename forces every reference inside the callback to be re-checked
against the renamed binding, which surfaces stale references the
type-checker can't. Treat each info-tier fire as a chance to verify
scope, not as a style nit.

### Out of scope for the iteration-context match (not active carve-outs)

The info tier is **scoped to iteration contexts** specifically because
the surrounding collection names the better variable. There is no
exemption logic for the shapes below — the iteration-scoped AST
match simply doesn't reach them. The earlier broad
`JsIdentifierBinding` match was tried in an earlier iteration and
produced a high library-idiom false-positive floor (~70% at the time;
re-measure before citing that number as still authoritative):

| Shape | Why exempt |
|---|---|


If a NEW shape surfaces high-signal fires that aren't covered above,
extend the gate (in `.biome-plugins/naming.grit`'s third tier) by
adding the specific AST pattern rather than reverting to a broader
`JsIdentifierBinding` match.

### Destructuring: Don't Rename to Abbreviations

```typescript
// WRONG
const { runId: rid, reportPath: rp } = options

// CORRECT
const { runId, reportPath } = options
```

### Index and Counter Variables: Name What They Walk

An index or counter is a name like any other — `i` tells the reader nothing about
what's being walked. Name it for the collection it indexes or the quantity it
counts: `rowIndex`, `dayOffset`, `attempt`. The old "single-char loop counter"
carve-out is gone — `for (let i …)` is not exempt.

```typescript
// WRONG
for (let i = 0; i < rows.length; i++) { render(rows[i]) }
rows.map((row, i) => <Row key={i} />)

// CORRECT
for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) { render(rows[rowIndex]) }
rows.map((row, rowIndex) => <Row key={rowIndex} />)
```

## Readability Over Cleverness

```typescript
// WRONG — clever one-liner
const status = issues.filter(issue => issue.state === 'STUCK').length > 0 ? 'degraded' : 'healthy'

// CORRECT — clear and scannable
const stuckIssues = issues.filter(issue => issue.state === 'STUCK')
const status = stuckIssues.length > 0 ? 'degraded' : 'healthy'
```

## One Operation Per Line

```typescript
// WRONG — hidden side effects
users.push(currentUser = await fetchUser(id))

// CORRECT — separate operations
const currentUser = await fetchUser(id)
users.push(currentUser)
```

## Explicit Over Implicit

```typescript
// WRONG — falsy check catches 0 and ''
if (value) { ... }
if (array.length) { ... }

// CORRECT — explicit checks
if (value !== null && value !== undefined) { ... }
if (array.length > 0) { ... }
```

## No Magic Numbers

Extract numeric literals to named constants:

```typescript
// WRONG
if ((Date.now() - ts) / 1000 > 300) { ... }

// CORRECT
const OTEL_WARNING_THRESHOLD_SECONDS = 300
if ((Date.now() - ts) / 1000 > OTEL_WARNING_THRESHOLD_SECONDS) { ... }
```
