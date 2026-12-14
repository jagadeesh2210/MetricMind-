import { NextResponse } from 'next/server';
import { loadFctMargin, clearWarehouseCache } from '@/lib/warehouseAdapter';

export async function GET() {
  try {
    clearWarehouseCache();
    const rows = loadFctMargin();

    const totalRevenue = rows.reduce((acc, r) => acc + (r.revenue || 0), 0);
    const totalCost = rows.reduce((acc, r) => acc + (r.cost || 0), 0);
    const totalMargin = rows.reduce((acc, r) => acc + (r.margin || 0), 0);
    const totalMarginPct = totalRevenue > 0 ? Math.round((totalMargin / totalRevenue) * 10000) / 100 : 0;

    const catMap: { [key: string]: { revenue: number; cost: number; margin: number } } = {};
    const regMap: { [key: string]: { revenue: number; cost: number; margin: number } } = {};

    for (const r of rows) {
      const cat = r.category || 'General';
      const reg = r.region || 'Global';

      if (!catMap[cat]) catMap[cat] = { revenue: 0, cost: 0, margin: 0 };
      catMap[cat].revenue += r.revenue;
      catMap[cat].cost += r.cost;
      catMap[cat].margin += r.margin;

      if (!regMap[reg]) regMap[reg] = { revenue: 0, cost: 0, margin: 0 };
      regMap[reg].revenue += r.revenue;
      regMap[reg].cost += r.cost;
      regMap[reg].margin += r.margin;
    }

    const byCategory = Object.keys(catMap).map(name => ({
      name,
      value: catMap[name].revenue,
      Revenue: catMap[name].revenue,
      Cost: catMap[name].cost,
      Margin: catMap[name].margin,
    }));

    const byRegion = Object.keys(regMap).map(name => ({
      name,
      value: regMap[name].revenue,
      revenue: regMap[name].revenue,
      cost: regMap[name].cost,
      margin: regMap[name].margin,
    }));

    const regionMarginPct = Object.keys(regMap).map(name => ({
      name,
      value: regMap[name].revenue > 0 ? Math.round((regMap[name].margin / regMap[name].revenue) * 10000) / 100 : 0
    }));

    return NextResponse.json({
      success: true,
      revenue: {
        total: totalRevenue,
        cost: totalCost,
        margin: totalMargin,
        marginPct: totalMarginPct,
        byCategory,
        byRegion,
      },
      margin_pct: {
        byRegion: regionMarginPct
      },
      regions: byRegion,
      categories: byCategory,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}