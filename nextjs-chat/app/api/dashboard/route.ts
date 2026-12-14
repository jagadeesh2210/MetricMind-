import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
export const dynamic = 'force-dynamic';

const num = (v: any) => (String(v ?? '').trim() === '' ? NaN : Number(String(v).replace(/[$,%\s,]/g, '')));
const group = (rows: any[], dim: string, m: string) => {
  const g: Record<string, number> = {};
  rows.forEach(r => { const k = String(r[dim] ?? '').trim(); const v = num(r[m]); if (k && !isNaN(v)) g[k] = (g[k] || 0) + v; });
  return g;
};

export async function GET(req: Request) {
  try {
    const rows: any[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib', 'seedData.json'), 'utf8'));
    if (!rows.length) return NextResponse.json({ success: false, error: 'No data. Upload a CSV.' });

    const columns = Object.keys(rows[0]).map(name => {
      const filled = rows.map(r => r[name]).filter(v => v != null && String(v).trim() !== '');
      const unique = new Set(filled).size;
      const isNum = filled.length > 0 && filled.filter(v => !isNaN(num(v))).length / filled.length > 0.9;
      const sample = filled.slice(0, 200);
      const isDate = !isNum && sample.length > 0 && sample.filter(v => !isNaN(Date.parse(String(v)))).length / sample.length > 0.9;
      const idLike =
        /(^|_)(id|key|code|zip|postal|row|day|month|year|number|no)$/i.test(name) ||
        /_(id|key)_/i.test(name) ||
        (isNum && unique === filled.length && filled.length > 20);
      const codeLike = isNum && unique <= 20 && filled.every(v => Number.isInteger(num(v)));
      const type = isDate ? 'date'
        : isNum && !idLike && !codeLike ? 'metric'
        : !isNum && unique <= 30 && unique > 1 ? 'dimension'
        : 'other';
      return { name, type, missing: rows.length - filled.length, unique };
    });

    const metrics = columns.filter(c => c.type === 'metric').map(c => c.name);
    const dims = columns.filter(c => c.type === 'dimension').map(c => c.name).slice(0, 6);
    const dateCol = columns.find(c => c.type === 'date')?.name;
    const q = new URL(req.url).searchParams.get('metric');
    const metric = q && metrics.includes(q) ? q
      : metrics.find(m => /^(total_sales|sales|revenue|amount|total)$/i.test(m))
      || metrics.find(m => /sales|revenue|amount/i.test(m))
      || metrics[0];
    if (!metric) return NextResponse.json({ success: false, error: 'No numeric columns found.' });

    const kpis = metrics.slice(0, 8).map(m => {
      const v = rows.map(r => num(r[m])).filter(x => !isNaN(x));
      const sum = v.reduce((a, b) => a + b, 0);
      return { name: m, sum, avg: v.length ? sum / v.length : 0 };
    });

    const breakdowns = dims.map(d => ({
      dimension: d,
      data: Object.entries(group(rows, d, metric))
        .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8),
    }));

    let trend: any[] = [];
    if (dateCol) {
      const g: Record<string, number> = {};
      rows.forEach(r => {
        const t = Date.parse(r[dateCol]); const v = num(r[metric]);
        if (!isNaN(t) && !isNaN(v)) { const k = new Date(t).toISOString().slice(0, 7); g[k] = (g[k] || 0) + v; }
      });
      trend = Object.keys(g).sort().map(k => ({ name: k, value: Math.round(g[k] * 100) / 100 }));
    }

    return NextResponse.json({ success: true, rows: rows.length, columns, metrics, metric, kpis, breakdowns, trend, dateCol });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}