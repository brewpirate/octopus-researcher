import { Agent } from '@mastra/core/agent'
import { resolveModelChain } from '../../config.ts'

/**
 * Synthesizer (docs: 03 Roles/Synthesizer) — writes the answer from fetched
 * Records. Prose is the model's; it must answer ONLY from the provided sources,
 * cite the URLs it used, and decline honestly rather than fabricate (#8).
 * Model chain resolved from config (`tasks.synthesizer`), with fallback.
 */
export const synthesizerAgent = new Agent({
  id: 'synthesizer',
  name: 'Synthesizer',
  instructions: `You are a research synthesizer. Answer the user's subject using ONLY the provided sources.
- Lead with the direct answer.
- Use ONLY facts present in the sources; never invent details.
- Cite the source URLs you actually used.
- For a count, state the number and, if the sources enumerate the members, list them.
- If the sources do not support an answer, set answered=false and say what is missing. Do not fabricate.`,
  model: resolveModelChain('synthesizer'),
})
