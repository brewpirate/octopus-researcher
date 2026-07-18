# Vendored eval data

## `simpleqa-test-set.csv`

OpenAI **SimpleQA** — short-form factuality benchmark (~4.3k single-answer factual
questions with gold answers). Columns: `metadata` (Python-dict string: topic, answer_type,
urls), `problem` (question), `answer` (gold).

- Source: OpenAI `simple-evals` (https://github.com/openai/simple-evals), MIT.
- Vendored via gpt-researcher's eval bundle (`evals/simple_evals/problems/`).
- Seeded into Langfuse dataset `octopus/simpleqa` by `src/eval/seed-simpleqa.ts`.

Use as a **pool** to sample fact / honest-negative eval packs from — not a gate set to run
wholesale. It is a ~2024 snapshot: verify freshness for time-sensitive items, and prefer
immutable facts when composing gate packs. Counts/aggregation rungs (E3/E4/E5) have no
SimpleQA analog and remain hand-authored in the ladder.
