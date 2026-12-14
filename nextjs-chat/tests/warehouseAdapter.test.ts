import { describe, it, expect } from "vitest";
import { loadFctMargin } from "@/lib/warehouseAdapter";

describe("warehouseAdapter (mirrors dbt fct_margin.sql, real Superstore data)", () => {
  const rows = loadFctMargin();

  it("loads all 9,994 Superstore orders", () => {
    expect(rows.length).toBe(9994);
  });

  it("computes margin as revenue - cost", () => {
    for (const r of rows) expect(r.margin).toBeCloseTo(r.revenue - r.cost, 5);
  });

  it("first order: Sales 261.96, Profit 41.9136 -> margin_pct 16 (%)", () => {
    expect(rows[0].revenue).toBeCloseTo(261.96, 2);
    expect(rows[0].margin).toBeCloseTo(41.9136, 4);
    expect(rows[0].margin_pct).toBeCloseTo(16, 2);
  });

  it("matches known dataset totals", () => {
    expect(rows.reduce((a, r) => a + r.revenue, 0)).toBeCloseTo(2297200.86, 0);
    expect(rows.reduce((a, r) => a + r.margin, 0)).toBeCloseTo(286397.02, 0);
  });

  it("has the expected dimension values", () => {
    expect([...new Set(rows.map((r) => r.region))].sort()).toEqual(["Central", "East", "South", "West"]);
    expect([...new Set(rows.map((r) => r.category))].sort()).toEqual(["Furniture", "Office Supplies", "Technology"]);
    expect([...new Set(rows.map((r) => r.segment))].sort()).toEqual(["Consumer", "Corporate", "Home Office"]);
  });
});