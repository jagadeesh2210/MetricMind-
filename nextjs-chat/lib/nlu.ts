// Rule-based NLU: natural language -> structured query (metric, groupBy, filters).
import { GOVERNED_METRIC_KEYS, DIMENSION_VALUES } from "./semanticLayer";
import type { StructuredQuery } from "./queryEngine";

export interface ConversationContext {
  lastMetric?: string;
  lastGroupBy?: string;
  lastFilters?: StructuredQuery["filters"];
}

const METRIC_SYNONYMS: Record<string, string> = {
  revenue: "revenue", sales: "revenue", income: "revenue",
  cost: "cost", costs: "cost", expense: "cost", expenses: "cost",
  margin: "margin", profit: "margin",
  "margin %": "margin_pct", "margin percent": "margin_pct", "margin percentage": "margin_pct", profitability: "margin_pct",
};

const DIMENSION_WORDS: Record<string, string> = {
  region: "region", regions: "region",
  category: "category", categories: "category",
  segment: "segment", segments: "segment",
};

const FOLLOW_UP_MARKERS = ["that", "this", "it", "instead", "now show", "and by"];

function findMetric(lower: string): string | undefined {
  const keys = Object.keys(METRIC_SYNONYMS).sort((a, b) => b.length - a.length);
  for (const k of keys) if (lower.includes(k)) return METRIC_SYNONYMS[k];
  return undefined;
}

function findGroupBy(lower: string): string | undefined {
  for (const word of Object.keys(DIMENSION_WORDS)) {
    if (["by", "per", "broken down by", "break it down by", "breakdown by"].some((p) => lower.includes(`${p} ${word}`))) {
      return DIMENSION_WORDS[word];
    }
  }
  return undefined;
}

/** Finds e.g. region=West, category=Technology, segment=Home Office (whole-word match). */
function findFilters(lower: string): NonNullable<StructuredQuery["filters"]> {
  const out: NonNullable<StructuredQuery["filters"]> = {};
  for (const [dim, values] of Object.entries(DIMENSION_VALUES)) {
    const hit = values.find((v) => new RegExp(`\\b${v.toLowerCase()}\\b`).test(lower));
    if (hit) (out as Record<string, string>)[dim] = hit;
  }
  return out;
}

export interface ParseResult { ok: true; query: StructuredQuery; narration: string }
export interface ParseFailure { ok: false; reason: "no_metric" | "ungoverned_metric"; attemptedMetric?: string }

export function parseMessage(message: string, context: ConversationContext = {}): ParseResult | ParseFailure {
  const lower = message.toLowerCase().trim();

  let metric = findMetric(lower);
  const isFollowUp = !metric && FOLLOW_UP_MARKERS.some((m) => lower.includes(m)) && !!context.lastMetric;
  if (!metric && isFollowUp) metric = context.lastMetric;

  if (!metric) return { ok: false, reason: "no_metric" };
  if (!GOVERNED_METRIC_KEYS.includes(metric)) return { ok: false, reason: "ungoverned_metric", attemptedMetric: metric };

  const groupBy = findGroupBy(lower) ?? (isFollowUp ? context.lastGroupBy : undefined);
  const filters = { ...(isFollowUp ? context.lastFilters : undefined), ...findFilters(lower) };

  const query: StructuredQuery = {
    metric,
    ...(groupBy ? { groupBy } : {}),
    ...(Object.keys(filters).length ? { filters } : {}),
  };
  const parts = [`metric=${metric}`];
  if (groupBy) parts.push(`groupBy=${groupBy}`);
  for (const [k, v] of Object.entries(filters)) parts.push(`${k}=${v}`);
  return { ok: true, query, narration: parts.join(", ") };
}
