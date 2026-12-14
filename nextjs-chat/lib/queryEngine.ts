// Week 2: Executes a structured query against the governed semantic layer.

import { METRICS } from "./semanticLayer";
import { loadFctMargin } from "./warehouseAdapter";
import type { MarginRow } from "./warehouseAdapter";

export interface StructuredQuery {
  metric: string;
  groupBy?: string;
  filters?: Partial<
    Record<"region" | "category" | "segment", string>
  >;
}

export interface QueryResultRow {
  group: string | null;
  value: number;
}

export interface QueryResult {
  metric: string;
  label: string;
  format: string;
  rows: QueryResultRow[];
  total: number;
}

function applyFilters(
  rows: MarginRow[],
  filters?: StructuredQuery["filters"]
): MarginRow[] {
  if (!filters) return rows;

  return rows.filter((r) =>
    Object.entries(filters).every(
      ([k, v]) =>
        !v ||
        String(r[k as keyof MarginRow]).toLowerCase() ===
          v.toLowerCase()
    )
  );
}

function aggregate(
  rows: MarginRow[],
  metricKey: string
): number {
  const def = METRICS[metricKey];

  if (!def) {
    throw new Error(`Unknown metric: ${metricKey}`);
  }

  if (def.agg === "sum") {
    return rows.reduce(
      (acc, r) =>
        acc + Number(r[def.column as keyof MarginRow] || 0),
      0
    );
  }

  if (def.agg === "ratio") {
    const num = rows.reduce(
      (acc, r) =>
        acc + Number(r[def.numerator as keyof MarginRow] || 0),
      0
    );

    const den = rows.reduce(
      (acc, r) =>
        acc + Number(r[def.denominator as keyof MarginRow] || 0),
      0
    );

    return den !== 0 ? num / den : 0;
  }

  throw new Error(`Unsupported aggregation: ${def.agg}`);
}

export function runQuery(query: StructuredQuery): QueryResult {
  const def = METRICS[query.metric];

  if (!def) {
    throw new Error(`Unknown metric: ${query.metric}`);
  }

  const all = loadFctMargin();
  const filtered = applyFilters(all, query.filters);

  if (!query.groupBy) {
    const value = aggregate(filtered, query.metric);

    return {
      metric: def.key,
      label: def.label,
      format: def.format,
      rows: [{ group: null, value }],
      total: value,
    };
  }

  const groups = Array.from(
    new Set(
      filtered.map((r) => String(r[query.groupBy as keyof MarginRow]))
    )
  ).sort();

  const rows: QueryResultRow[] = groups.map((g) => ({
    group: g,
    value: aggregate(
      filtered.filter(
        (r) => String(r[query.groupBy as keyof MarginRow]) === g
      ),
      query.metric
    ),
  }));

  return {
    metric: def.key,
    label: def.label,
    format: def.format,
    rows,
    total: aggregate(filtered, query.metric),
  };
}