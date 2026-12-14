// Capstone: LLM-backed NL -> structured query, used only when the rule-based
// parser can't find a metric. Output is validated against the governed
// semantic layer, so the LLM can never introduce an ungoverned metric.
import { GOVERNED_METRIC_KEYS, GOVERNED_DIMENSION_KEYS, DIMENSION_VALUES } from "./semanticLayer";
import { parseMessage } from "./nlu";
import type { ConversationContext, ParseResult, ParseFailure } from "./nlu";
import type { StructuredQuery } from "./queryEngine";

type Out = ParseResult | ParseFailure;

/** Pure guardrail: turns raw LLM JSON into a safe query, or refuses. */
export function validateLlmOutput(raw: any): Out {
  const metric = raw?.metric;
  if (!metric) return { ok: false, reason: "no_metric" };
  if (!GOVERNED_METRIC_KEYS.includes(metric)) return { ok: false, reason: "ungoverned_metric", attemptedMetric: String(metric) };
  const groupBy = GOVERNED_DIMENSION_KEYS.includes(raw.groupBy) ? raw.groupBy : undefined;
  const filters: NonNullable<StructuredQuery["filters"]> = {};
  for (const [dim, values] of Object.entries(DIMENSION_VALUES)) {
    const hit = values.find((v) => v.toLowerCase() === String(raw[dim] ?? "").toLowerCase());
    if (hit) (filters as Record<string, string>)[dim] = hit;
  }
  const query: StructuredQuery = { metric, ...(groupBy ? { groupBy } : {}), ...(Object.keys(filters).length ? { filters } : {}) };
  return { ok: true, query, narration: `llm: metric=${metric}${groupBy ? `, groupBy=${groupBy}` : ""}` };
}

export async function llmParse(message: string, context: ConversationContext = {}): Promise<Out | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const system =
    `Convert a business question into JSON only, no prose. Keys: metric (one of ${GOVERNED_METRIC_KEYS.join(", ")}, else null), ` +
    `groupBy (${GOVERNED_DIMENSION_KEYS.join(", ")} or null), ` +
    Object.entries(DIMENSION_VALUES).map(([d, v]) => `${d} (${v.join(", ")} or null)`).join(", ") + `. ` +
    `revenue=sales/top line, cost=spending, margin=profit in currency, margin_pct=profit as a percentage. ` +
    `If the question is about anything else, metric must be null. Previous query: ${JSON.stringify(context)}`;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6", max_tokens: 200, system, messages: [{ role: "user", content: message }] }),
    });
    const data = await res.json();
    const text: string = data.content?.[0]?.text ?? "";
    return validateLlmOutput(JSON.parse(text.replace(/```json|```/g, "").trim()));
  } catch {
    return null; // network/parse failure -> fall back to the rule-based result
  }
}

/** Rules first (free, deterministic); LLM only when rules find no metric. */
export async function parseHybrid(message: string, context: ConversationContext = {}): Promise<Out> {
  const rules = parseMessage(message, context);
  if (rules.ok || rules.reason === "ungoverned_metric") return rules;
  return (await llmParse(message, context)) ?? rules;
}
