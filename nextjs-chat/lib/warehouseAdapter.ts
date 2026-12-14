import fs from 'fs';
import path from 'path';

export interface MarginRow {
  order_id: string | number;
  region: string;
  category: string;
  segment: string;
  revenue: number;
  cost: number;
  margin: number;
  margin_pct: number;
}

let cache: MarginRow[] | null = null;

export function loadFctMargin(): MarginRow[] {
  if (cache) return cache;

  try {
    // Look specifically in lib/seedData.json where uploads are saved
    const seedPath = path.join(process.cwd(), 'lib', 'seedData.json');
    let rawData: any[] = [];

    if (fs.existsSync(seedPath)) {
      const fileContent = fs.readFileSync(seedPath, 'utf8');
      const parsed = JSON.parse(fileContent);
      if (Array.isArray(parsed) && parsed.length > 0) {
        rawData = parsed;
      }
    }

    cache = rawData.map((r: any, i: number) => {
      const revenue = Number(r.Sales || r.sales || r.REVENUE || r.revenue || r.total_sales || r.TotalSales || r.Amount || 0);
      const profit = Number(r.Profit || r.profit || r.PROFIT || r.Margin || r.margin || r.MARGIN || (revenue - Number(r.cost || 0)) || 0);
      const cost = Number(r.Cost || r.cost || r.COST || (revenue - profit) || 0);

      return {
        order_id: r.Order_ID || r.order_id || r.sales_order_number || i + 1,
        region: r.Region || r.region || r.sales_territory_region || r.Market || "Global",
        category: r.Category || r.category || r.product_name || r.Department || "General",
        segment: r.Segment || r.segment || r.reseller_business_type || "Standard",
        revenue,
        cost: cost >= 0 ? cost : 0,
        margin: profit,
        margin_pct: revenue !== 0 ? Math.round((profit / revenue) * 10000) / 100 : 0,
      };
    });

    return cache;
  } catch (error) {
    console.error("Error loading warehouse data:", error);
    return [];
  }
}

export function clearWarehouseCache() {
  cache = null;
}