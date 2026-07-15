# 06 · Features — Report Types (output scope & deliverable shape)

> Status: `HYPOTHESIS` (the two-axis model is design intent — see glossary) + `OPEN`
> (production mechanism and template catalog undecided). This is the home doc for
> **axis 2 — output scope**; the companion to `07 Research Levels` (axis 1 — effort).
> User-facing selection lives in `05 UI/Product UI.md`; routing is owned by triage (D7).

## The two axes (why output scope is its own doc)
Octopus matches **both** its research approach **and** its output to the subject (vision:
"output scaled to the subject — from a single summary to multiple in-depth reports"). Two
**independent** axes:

| Axis | What it varies | By | Home |
|---|---|---|---|
| **Research level** (effort) | how hard the system works | question *complexity* | `07 Research Levels` |
| **Output scope** (deliverable) | shape + breadth of what's produced | subject *breadth* | this doc |

Independence is the bet (`HYPOTHESIS` — two-axis model is design intent): a simple question
can still want a deep report; a broad topic can be shallow-but-wide. Conflating effort and
output was implicit in v1's one-size-fits-all pipeline (the root failure this project exists
to undo).

## Three distinct levers (do not conflate)
The UI exposes three decoupled dimensions; triage (D7) turns them into an approach — they are
*inputs to triage*, not overrides:

- **Report depth** — quick response / a few paragraphs / a few pages. Speaks to the
  **research loops needed to gather the data** for that depth (→ Tier-2 `dountil` loop count).
  A depth lever, *not* a tier and *not* synthesis-only. Capped by **budget** (loops cost) +
  **findability** (thin subject → honest-partial, never padded, #8).
- **Output scope** — how many deliverables: **single summary … N in-depth reports**. This axis.
- **Report template** — which **format/type** each deliverable takes (see below).

`Report depth` and `output scope` are orthogonal: one deep report is not the same request as
many shallow ones.

## Output scope levels
| Scope | Deliverable | Typical producing tier |
|---|---|---|
| **Summary** | a single short answer / summary | Tier 1 |
| **Single report** | one in-depth cited report | Tier 2 |
| **Multiple reports** | N in-depth reports across sub-topics | Tier 3 |

The tier column is **typical, not fixed** (`HYPOTHESIS`): the axes are independent, so triage
picks scope from subject *breadth* while the tier that runs is picked from *complexity*. The
per-tier "Output scopes supported" lines in `07 Research Levels/Tier {1,2,3}.md` are the source.

## Report templates (the "types")
A **template** is the format/structure a deliverable is rendered in. `OPEN` — no fixed catalog
is decided yet. Candidate dimensions (illustrative, NOT a decided list):
- structured/sectioned brief vs narrative prose;
- table/dataset-first vs discussion-first;
- citation-block style (Records → cited sources).

Carried constraint (`PROVEN` lesson, `03 Roles/Synthesizer.md`): numbers and citations come
from **code-captured Records + code-computed aggregations**, never model estimates. The
template governs *presentation*, not *provenance* — no template may reintroduce hand-counted
numbers or uncited claims.

## The honest-negative / partial deliverable (`MUST`, principle #8)
A "none identified / partial + coverage + why" result is a **first-class output type**, not an
error screen (`02 Workflows` no-silent-empty; `05 UI` renders it, not as a failure). Every
scope above has a negative/partial form:
- Summary → honest "no answer found + what was searched + why".
- Report(s) → partial report + explicit coverage gaps.

Never padded to fill a template; never fabricated to satisfy a requested scope.

## Open questions
- **Production mechanism** (`OPEN`; ties to `02 Workflows` "Output-scope production"): single
  summary vs multiple reports — a planner that fans out sub-topics? N synthesis passes?
- **Synthesizer topology** (`OPEN`; `03 Roles/Synthesizer.md`): one Synthesizer per report, or
  one composing several?
- **Template catalog** (`OPEN`): which concrete templates ship, and whether the template is
  user-chosen or triage-inferred from the subject.
- **Depth → loop-count mapping** (`OPEN`; `05 UI`): how `report depth` translates into a
  Tier-2 loop budget — a design bet, not yet run.

## Cross-refs
`00 Project` (vision: output scaled to subject) · `00 Project/01-concepts-and-glossary.md`
(Output scope / deliverable) · `05 UI/Product UI.md` (user selection) · `07 Research Levels`
(axis 1 + per-tier supported scopes) · `02 Workflows` (output-scope production, `OPEN`) ·
`03 Roles/Synthesizer.md` · `08 Decisions` (D3 UI, D7 triage routes scope) · `09 Hypotheses`
(two-axis model is design intent).
