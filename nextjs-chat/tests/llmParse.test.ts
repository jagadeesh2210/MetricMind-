import { describe, it, expect, vi, afterEach } from "vitest";
import { validateLlmOutput, parseHybrid } from "@/lib/llmParse";

const mockLlm = (json: object) =>
  vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ content: [{ text: JSON.stringify(json) }] }) })));
afterEach(() => { vi.unstubAllGlobals(); delete process.env.ANTHROPIC_API_KEY; });

describe("validateLlmOutput (guardrail on LLM output)", () => {
  it("accepts a governed query and normalises region", () => {
    const r = validateLlmOutput({ metric: "margin", groupBy: "region", region: "west", category: "technology" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.query).toEqual({ metric: "margin", groupBy: "region", filters: { region: "West", category: "Technology" } });
  });
  it("refuses a metric the LLM invented", () => {
    const r = validateLlmOutput({ metric: "churn" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("ungoverned_metric");
  });
  it("drops invalid dimension, region and category values", () => {
    const r = validateLlmOutput({ metric: "cost", groupBy: "customer", region: "Mars", category: "toys" });
    expect(r.ok && r.query).toEqual({ metric: "cost" });
  });
});

describe("parseHybrid", () => {
  it("does not call the LLM when rules already succeed", async () => {
    process.env.ANTHROPIC_API_KEY = "k";
    mockLlm({ metric: "cost" });
    const r = await parseHybrid("revenue by region");
    expect(r.ok && r.query.metric).toBe("revenue");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("falls back to the LLM for phrasings the rules miss", async () => {
    process.env.ANTHROPIC_API_KEY = "k";
    mockLlm({ metric: "revenue", groupBy: "category" });
    const r = await parseHybrid("how much did we earn per product type");
    expect(r.ok && r.query).toEqual({ metric: "revenue", groupBy: "category" });
  });
  it("falls back to the rule failure when no API key is set", async () => {
    const r = await parseHybrid("how much did we earn");
    expect(r.ok).toBe(false);
  });
});
