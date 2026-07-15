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
| 99 | **Findings** | Receipts-backed v1 code inventory + session evidence |

