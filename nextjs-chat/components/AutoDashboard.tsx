'use client';
import { useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const short = (n: number) => Intl.NumberFormat('en', { notation: 'compact' }).format(n);
const card: React.CSSProperties = { border: '1px solid #ddd', borderRadius: 8, padding: 12, background: '#fff' };

export default function AutoDashboard() {
  const [d, setD] = useState<any>(null);
  const load = (m = '') =>
    fetch('/api/dashboard' + (m ? `?metric=${encodeURIComponent(m)}` : ''), { cache: 'no-store' }).then(r => r.json()).then(setD);
  useEffect(() => { load(); }, []);

  if (!d) return <p>Loading...</p>;
  if (!d.success) return <p>{d.error}</p>;

  return (
    <div style={{ display: 'grid', gap: 16, margin: '24px 0' }}>
      <div style={{ ...card, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <b>{d.rows.toLocaleString()} rows · {d.columns.length} columns</b>
        <select value={d.metric} onChange={e => load(e.target.value)}>
          {d.metrics.map((m: string) => <option key={m}>{m}</option>)}
        </select>
        <button onClick={() => load(d.metric)}>Refresh</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
        {d.kpis.map((k: any) => (
          <div key={k.name} style={card}>
            <small>{k.name}</small>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{short(k.sum)}</div>
            <small>avg {fmt(k.avg)}</small>
          </div>
        ))}
      </div>

      {d.trend.length > 1 && (
        <div style={card}>
          <b>{d.metric} over time</b>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={d.trend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis width={60} tickFormatter={short} />
              <Tooltip formatter={(v: any) => fmt(Number(v))} />
              <Line dataKey="value" stroke="#4f46e5" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 12 }}>
        {d.breakdowns.map((b: any) => (
          <div key={b.dimension} style={card}>
            <b>{d.metric} by {b.dimension}</b>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={b.data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={60} tick={{ fontSize: 11 }} />
                <YAxis width={60} tickFormatter={short} />
                <Tooltip formatter={(v: any) => fmt(Number(v))} />
                <Bar dataKey="value" fill="#4f46e5" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>

      <div style={{ ...card, overflowX: 'auto' }}>
        <b>Data profile</b>
        <table style={{ width: '100%', fontSize: 13 }}>
          <thead><tr><th align="left">Column</th><th align="left">Type</th><th align="left">Unique</th><th align="left">Missing</th></tr></thead>
          <tbody>{d.columns.map((c: any) => <tr key={c.name}><td>{c.name}</td><td>{c.type}</td><td>{c.unique}</td><td>{c.missing}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}