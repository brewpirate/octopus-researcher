# Mastra · Agent Skills (verified, v1.50.1)

Verified facts + options; use **deferred**. `createSkill` from `@mastra/core/skills`; follows the Agent Skills spec (agentskills.io). No beta flag stated.

## What it is
**Skills = reusable instructions (+ reference docs) that teach an agent a task.** Attach via the agent `skills` config, or on a **workspace** (filesystem discovery). When configured, the agent automatically gets `skill`, `skill_read`, `skill_search` tools to discover/load skills mid-conversation.

## Defining skills
- **Inline:** `createSkill({ name, description, instructions, references? })` — `references` bundles supporting docs the agent reads via `skill_read` (like `references/` in a filesystem skill).
- **Filesystem path:** `skills: ['./skills/code-review']` — reads `SKILL.md` dirs (`LocalSkillSource`), same format as workspace skills.
- **Dynamic:** `skills: ({ requestContext }) => SkillInput[]` — per-request resolution (e.g. by role).
- **Merge:** agent `skills` + workspace skills merge; **agent-level wins** on name conflict.

## Programmatic access
`agent.getSkill(name)` / `agent.listSkills()` — read skills from workflows / API routes.

## Relevance to our design (facts, not decided)
- A way to **modularize agent instructions + reference knowledge** (e.g. domain guides — "reading roll-call tables," "citation format") separate from the base prompt, loaded on demand via the skill tools.
- Same portable **skills format** as the agent-skills spec.
- Whether our agents (Triager / Searcher / Analyzer / …) use skills vs inline instructions is a `03 Roles` / prompt-design choice.

## Citations
Sources: [docs/agents/skills](https://mastra.ai/docs/agents/skills) · [reference/agents/createSkill](https://mastra.ai/reference/agents/createSkill) · [getSkill](https://mastra.ai/reference/agents/getSkill) · [listSkills](https://mastra.ai/reference/agents/listSkills). *(Links verified in `llms.txt`; v1.50.1.)*
