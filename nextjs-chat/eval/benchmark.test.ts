// Capstone benchmark: rule-based vs hybrid (rules + LLM). Run: npm run eval
// Set ANTHROPIC_API_KEY to include the hybrid column.
import { it, expect } from "vitest";
import { parseMessage } from "@/lib/nlu";
import { parseHybrid } from "@/lib/llmParse";

type Exp = { metric: string; groupBy?: string; region?: string; category?: string } | null;
const CASES: [string, Exp][] = [
  ["revenue", { metric: "revenue" }],
  ["show sales by region", { metric: "revenue", groupBy: "region" }],
  ["total income in Technology", { metric: "revenue", category: "Technology" }],
  ["cost in West", { metric: "cost", region: "West" }],
  ["expenses by category", { metric: "cost", groupBy: "category" }],
  ["profit by region", { metric: "margin", groupBy: "region" }],
  ["margin % in East", { metric: "margin_pct", region: "East" }],
  ["profitability by category", { metric: "margin_pct", groupBy: "category" }],
  ["how much did we earn in Furniture", { metric: "revenue", category: "Furniture" }],
  ["top line by region", { metric: "revenue", groupBy: "region" }],
  ["how much did we spend in South", { metric: "cost", region: "South" }],
  ["what is left after costs by category", { metric: "margin", groupBy: "category" }],
  ["how profitable are we in Central", { metric: "margin_pct", region: "Central" }],
  ["profit rate by region", { metric: "margin_pct", groupBy: "region" }],
  ["customer churn", null],
  ["employee headcount by region", null],
  ["what's the weather", null],
  ["website traffic in Technology", null],
];
const norm = (q: any) => (q ? JSON.stringify({ metric: q.metric, groupBy: q.groupBy, region: q.filters?.region ?? q.region, category: q.filters?.category ?? q.category }) : null);

async function score(name: string, parse: (m: string) => any) {
  let correct = 0, wrong = 0, refused = 0;
  for (const [q, exp] of CASES) {
    const r = await parse(q);
    const got = r.ok ? norm(r.query) : null;
    if (got === norm(exp)) correct++;
    else if (got === null) refused++;
    else wrong++; // answered, but with the wrong query = hallucination
  }
  const n = CASES.length;
  console.log(`${name.padEnd(12)} accuracy=${(correct / n).toFixed(2)}  wrong-answer(hallucination)=${(wrong / n).toFixed(2)}  wrongly-refused=${(refused / n).toFixed(2)}`);
  return { correct, wrong, refused };
}

it("benchmarks parsers", async () => {
  console.log(`\nMetricMind parser benchmark (${CASES.length} questions)`);
  const rules = await score("rule-based", async (m) => parseMessage(m));
  expect(rules.correct).toBeGreaterThan(0);
  if (process.env.ANTHROPIC_API_KEY) await score("hybrid(LLM)", (m) => parseHybrid(m));
  else console.log("hybrid(LLM)  skipped: set ANTHROPIC_API_KEY to run");
});
