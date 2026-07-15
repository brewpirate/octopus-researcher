import { afterEach, describe, expect, it } from "vitest";
import { MAX_ITERATIONS, researchWorkflow } from "./research.workflow.ts";
import { setRetrievalProvider } from "../tools/retrieval.ts";
import { createFixtureProvider, type FixtureMode } from "../tools/retrieval.fixture.ts";
import { researchResultSchema, type ResearchResult } from "../domain/types.ts";

async function runResearch(subject: string, mode: FixtureMode): Promise<ResearchResult> {
  setRetrievalProvider(createFixtureProvider(mode));
  const run = await researchWorkflow.createRun();
  const result = await run.start({ inputData: { subject } });
  if (result.status !== "success") {
    throw new Error(`workflow status=${result.status}: ${JSON.stringify(result)}`);
  }
  return researchResultSchema.parse(result.result);
}

afterEach(() => setRetrievalProvider(null));

describe("code-owned research loop", () => {
  it("stops early when coverage is met (does not burn the cap)", async () => {
    const r = await runResearch("what is the capital of France", "normal");
    expect(r.iterations).toBe(1);
    expect(r.stopReason).toBe("coverage-met");
    expect(r.outcome).toBe("partial");
    expect(r.records.length).toBeGreaterThan(0);
  });

  it("fires the code-gated aggregate on a count-shaped subject", async () => {
    const r = await runResearch("how many Republican legislators voted Yea", "count");
    expect(r.aggregation).toBeDefined();
    // 3 rows, 2 distinct names (Alice duplicated) -> distinct count = 2
    expect(r.aggregation?.count).toBe(2);
    expect(r.aggregation?.values.sort()).toEqual(["Alice", "Bob"]);
    expect(r.outcome).toBe("answered");
  });

  it("does NOT aggregate a non-count subject even with tabular rows absent", async () => {
    const r = await runResearch("describe the tradeoffs of HTMX", "normal");
    expect(r.aggregation).toBeUndefined();
  });

  it("honours the hard iteration cap when it never converges", async () => {
    const r = await runResearch("an unresolvable question", "never-done");
    expect(r.iterations).toBe(MAX_ITERATIONS);
    expect(r.stopReason).not.toBe("coverage-met");
  });

  it("emits an honest-negative (never a silent empty) when nothing is found", async () => {
    const r = await runResearch("a subject with no sources", "empty");
    expect(r.outcome).toBe("none");
    expect(r.records.length).toBe(0);
    expect(r.summary).toMatch(/honest-negative/i);
  });
});
