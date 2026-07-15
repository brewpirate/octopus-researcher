# Mastra · AgentController (v1.50.1)

> **BETA — "subject to breaking changes in MINOR versions until it graduates."** More volatile than durable agents / signals.

Verified facts + tradeoffs; **fit is undecided.**

## What it is
A **session controller for interactive agent apps** (`@mastra/core/agent-controller`, `new AgentController({ agent, storage, modes })`) that sits between UI and the agent loop: persistent **threads + state**, **modes** (switch instructions/tools/model on one thread), **tool approvals** (HITL), **subagents** (forkable), **model management**, **follow-ups/steering** (`session.steer` = abort+resend, `followUp`; built on signals), and an **event system** (typed events + coalesced `AgentControllerDisplayState` snapshots to drive a live UI). Flagship: Mastra Code (terminal coding agent).

## Capabilities that map to our surfaces
- **Event system + display snapshots** → a live-UI substrate (agent activity → typed events → UI) relevant to D3 live-progress.
- **Persistent threads/state across restarts** → durable (D3).
- **Steering** (`steer`/`followUp`) → durable steering path (signals).
- **Subagents** → a delegation mechanism (distinct from supervisor agents).

## Tradeoffs to weigh (fit = `OPEN`)
- **Interaction-model:** AgentController targets *interactive, multi-mode, conversational* agents ("collaborator, not a one-shot endpoint"). Our product shape is configure → launch → async run → notify → view report. Modes/conversational-session/interactive-approval may or may not map.
- **Beta risk:** breaks in *minor* versions (higher than the other betas).
- **Coupling:** its session/display-state is Mastra's — using it as run-state would put run-state in a Mastra abstraction (weigh against the "run-state store is ours" idea). It also deletes terminal snapshots (history would still need a separate store).
- **Two shapes of use:** (a) adopt AgentController as the UI/run-state/steering substrate; (b) keep an own run-state + API and borrow only the event/display *pattern*. Both are on the table.

## Citations
Sources: [docs/agent-controller/overview](https://mastra.ai/docs/agent-controller/overview) · [session](https://mastra.ai/docs/agent-controller/session) · [subagents](https://mastra.ai/docs/agent-controller/subagents) · [long-running-agents/signals](https://mastra.ai/docs/long-running-agents/signals). Beta; `onIterationComplete` observation-only on durable agents. *(Links verified in `llms.txt`; v1.50.1.)*
