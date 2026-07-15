# Mastra · PubSub (verified, v1.50.1)

Verified facts + options; use **deferred**. Internal **event bus**; set once via `new Mastra({ pubsub })`. Default = in-process `EventEmitterPubSub` (no setup). Stable.

## What rides the bus
One bus for all: **workflow execution** (scheduler publishes `workflow.start`; a long-lived worker consumes; step/lifecycle events flow over it), **scheduled workflows**, **background tasks** (lifecycle fan-out → live task streams), **agent signals** (signal → thread-topic event → reaches a run in another process), **resumable streams** (per-run chunks → reconnect replay). The backend you pick applies to all at once.

## Delivery + distribution
- **Pull** (long-lived worker loop; distributed backends) / **Push** (in-process or HTTP; default).
- **Consumer group** → events split across the group (each handled once); **no group** → every subscriber gets every event (fan-out).

## Backends
| Backend | Scope | Mode | Package |
|---|---|---|---|
| `EventEmitterPubSub` (default) | single process | pull+push | `@mastra/core` |
| `UnixSocketPubSub` | multi-process, one host | push | `@mastra/core` |
| `RedisStreamsPubSub` | distributed, multi-host | pull | `@mastra/redis-streams` |
| `GoogleCloudPubSub` | distributed, multi-host | pull | `@mastra/google-cloud-pubsub` |

Default in-process bus **doesn't persist events and doesn't cross processes**. Distributed backends persist → support replay. To add replay to in-process, wrap `EventEmitterPubSub` in `CachingPubSub` (+ `InMemoryServerCache`).

## Relevance to our design (facts, not decided)
- **Confirms signals need a distributed backend** (`durability-and-run-state.md`, `orchestration.md`): **agent signals cross process boundaries only with Redis / GCP**. With the in-process default, a signal sent to a run owned by another instance **never arrives → cross-process steering is silently dropped** (the run continues *unsteered*). *(Duplicate-run on cross-process resume is a **separate** `steer()` / lease-ownership failure — see `loop-and-steering.md` — not caused by this signal loss.)* Beta signal-steering across instances requires Redis / GCP pubsub.
- **Single-instance topology → default suffices.** Our stack (D11: one Hono / HTMX Node server, single-user) runs workflow execution + background tasks in-process on `EventEmitterPubSub` — **no Redis needed** unless we scale to multiple instances / hosts.
- **Resumable streams / SSE reconnect:** distributed backends replay natively; in-process needs `CachingPubSub`. But our **run-state store (D9)** is the progress source of truth — an SSE client reconnecting re-reads current state from D9, so pubsub replay is likely **unnecessary** (D9 covers reconnect). Only needed for exact missed-chunk replay.

## Citations
Sources: [docs/server/pubsub](https://mastra.ai/docs/server/pubsub) · reference/pubsub — [base](https://mastra.ai/reference/pubsub/base) / [event-emitter](https://mastra.ai/reference/pubsub/event-emitter) / [redis-streams](https://mastra.ai/reference/pubsub/redis-streams) / [caching-pubsub](https://mastra.ai/reference/pubsub/caching-pubsub). *(Links verified in `llms.txt`; v1.50.1.)*
