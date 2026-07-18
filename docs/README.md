# Project Octopus — Research & Design Docs

Design docs for the next-generation research system (successor to `deep-research-ts` / v1).

**Anchor.** v1's root failure was **one-size-fits-all** — one pipeline forced onto every question shape. Octopus differentiates: **route each question to a research level matched to its shape.**

**Discipline (learned the hard way in v1).** Every claim is tagged `PROVEN` / `HYPOTHESIS` / `OPEN`. Receipts live in **99 Findings**; bets live in **Hypotheses**; ratified choices live in **Decisions** (each with a status). A bet may never be written as a principle. Only *running* graduates a hypothesis to a decision.

## Reading order
| # | Section | Holds |
|---|---|---|
| 00 | **Project** | Problem, why v1 failed, goals/non-goals, what "differentiated" means |
| 01 | **Architecture** | High-level shape: triage → levels → synthesis; how pieces fit |
| 02 | **Workflows** | Control + data flows (per level, triage routing, escalation) |
| 03 | **Roles** | Each role: responsibility, model class, judgment-vs-plumbing, I/O |
| 04 | **Tools** | Tool inventory; code-driven vs agent-invoked |
| 05 | **UI** | Run-trigger + report/trace views (replaces Studio) |
| 06 | **Features** | Capabilities / scope |
| 07 | **Research Levels** | Triage + Tiers 1/2/3 — the differentiation core |
| 08 | **Decisions** | Status-tagged decision records (D#) |
| 09 | **Hypotheses** | Bets ledger + how each gets killed |
| 10 | **Evaluation** | Question ladder (`Baseline Questions`) + the as-built measurement pipeline — harness, deterministic scorers, LLM judges, Langfuse-as-code (`Eval Pipeline`) |
| 11 | **Flows** | Diagram-first as-built data/control flows per subsystem (research workflow, retrieval, configuration, observability, dashboard) — the payloads on every edge, with receipts |
| 99 | **Findings** | Receipts-backed v1 code inventory + session evidence |

**Reproducibility.** The eval substrate — Langfuse LLM connection, judge evaluators, evaluation rules, datasets, and the pinned/hardened self-hosted stack — is **code**: declared in `src/eval/langfuse.manifest.ts`, reconciled by the `packages/langfuse-setup` package (`npm run langfuse:setup` from scratch, `npm run langfuse:provision` against a running instance). See Decisions **D12–D15** and `10 Evaluation/Eval Pipeline.md`.

**API reference.** `npm run docs` renders the source doc-comments to `docs/api/`
(git-ignored) via TypeDoc. Core modules carry `@see` links back to the matching
`11 Flows/` diagram, so source, API reference, and flow docs stay cross-navigable.

