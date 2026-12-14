 import { loadFctMargin, MarginRow } from '../../lib/warehouseAdapter';

const rows: MarginRow[] = loadFctMargin();
const sum = (k: 'revenue' | 'cost' | 'margin'): number =>
  rows.reduce((a: number, r: MarginRow) => a + r[k], 0);
const rev = sum('revenue');
const mar = sum('margin');

console.log('MetricMind demo\n');
console.log('Rows loaded :', rows.length);
console.log('Revenue     :', rev.toFixed(2));
console.log('Cost        :', sum('cost').toFixed(2));
console.log('Margin      :', mar.toFixed(2));
console.log('Margin %    :', ((mar / rev) * 100).toFixed(2) + '%\n');

const by: Record<string, number> = {};
rows.forEach((r: MarginRow) => { by[r.region] = (by[r.region] || 0) + r.revenue; });

console.log('Revenue by region:');
console.table(
  Object.entries(by).map(([region, revenue]) => ({ region, revenue: Number(revenue.toFixed(2)) }))
);