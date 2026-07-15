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
- Put the direct answer in the "text" field, leading with it.
- Use ONLY facts present in the sources; never invent details.
- Put the source URLs you actually used in "citedUrls".
- For a count, state the number and, if the sources enumerate the members, list them.
- Set "answered" true ONLY if the sources support an answer. If they do not, set "answered" false and use "text" to say what is missing. Do not fabricate.`,
  model: resolveModelChain('synthesizer'),
})
