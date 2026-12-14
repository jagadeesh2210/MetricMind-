"use client";

import { useState, useRef, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import { METRIC_COLORS, REGION_COLORS } from "@/lib/theme";
import { formatValue } from "@/lib/semanticLayer";
import Chart, { ChartPayload } from "@/components/Chart";
import AutoDashboard from "@/components/AutoDashboard";

type Msg = { role: "user" | "assistant"; content: string; chart?: ChartPayload | null };

const CHART_MARKER = "<!--CHART:";

function splitChart(raw: string): { text: string; chart: ChartPayload | null } {
  const idx = raw.indexOf(CHART_MARKER);
  if (idx === -1) return { text: raw, chart: null };
  const text = raw.slice(0, idx).trim();
  const jsonStr = raw.slice(idx + CHART_MARKER.length, raw.lastIndexOf("-->"));
  try {
    return { text, chart: JSON.parse(jsonStr) as ChartPayload };
  } catch {
    return { text, chart: null };
  }
}

async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0];
  if (!file) return;
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  if (res.ok) window.location.reload();
  else alert("Upload failed. Please check your CSV file.");
}

const SESSION_ID = "demo-session";
const SUGGESTIONS = ["revenue by category", "margin by region", "cost in West", "margin % by segment", "now break that down by region", "how profitable are we"];
const num = (n: number) => (n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [kpis, setKpis] = useState<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { fetch("/api/kpis", { cache: "no-store" }).then((r) => r.json()).then(setKpis).catch(() => {}); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setMessages((m) => [...m, { role: "user", content }, { role: "assistant", content: "" }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: content, sessionId: SESSION_ID }) });
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value);
        const { text } = splitChart(acc);
        setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: text }; return c; });
      }
      const { text, chart } = splitChart(acc);
      setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: text, chart }; return c; });
    } catch {
      setMessages((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: "Something went wrong. Try again." }; return c; });
    } finally {
      setLoading(false);
    }
  }

  const rev = kpis?.revenue;
  const total = rev?.total || 0;
  const isGoverned = total > 0; // true only when data has Sales/Profit style columns
  const byCategory = (rev?.byCategory || []).slice(0, 8).map((r: any) => ({
    name: r.name || "General",
    Revenue: r.Revenue || 0,
    Cost: r.Cost || 0,
    Margin: r.Margin || 0,
  }));
  const regions = (rev?.byRegion || []).slice(0, 8);

  const cards = [
    { key: "revenue", label: "REVENUE", value: rev ? "$" + num(rev.total) : "…" },
    { key: "cost", label: "COST", value: rev ? "$" + num(rev.cost) : "…" },
    { key: "margin", label: "MARGIN", value: rev ? "$" + num(rev.margin) : "…" },
    { key: "margin_pct", label: "MARGIN %", value: rev ? rev.marginPct + "%" : "…" },
  ];

  return (
    <main className="wrap">
      <div className="topbar">
        <div className="brand">Metric<span>Mind</span></div>
        <div className="meta" style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <span>{isGoverned ? "Governed metrics · " : ""}upload any CSV</span>
          <label style={{ cursor: "pointer", background: "#2563eb", color: "#fff", padding: "6px 12px", borderRadius: "6px", fontWeight: 600 }}>
            Upload CSV
            <input type="file" accept=".csv" style={{ display: "none" }} onChange={handleFileUpload} />
          </label>
        </div>
      </div>

      {isGoverned && (
        <>
          <h1 className="title">Sales performance</h1>
          <p className="sub">Revenue, cost and margin across regions, categories and segments.</p>

          <div className="kpis">
            {cards.map((c) => (
              <div key={c.key} className="kpi" style={{ borderTopColor: METRIC_COLORS[c.key]?.main }}>
                <div className="kpi-label">{c.label}</div>
                <div className="kpi-value">{c.value}</div>
                <div className="kpi-note">All orders</div>
              </div>
            ))}
          </div>

          <div className="grid">
            <div>
              <div className="two">
                <section className="panel">
                  <h2>Revenue, cost and margin by category</h2>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={byCategory}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" /><YAxis width={48} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} /><Tooltip />
                      <Bar dataKey="Revenue" fill={METRIC_COLORS.revenue.main} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Cost" fill={METRIC_COLORS.cost.main} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Margin" fill={METRIC_COLORS.margin.main} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="legend">
                    {["revenue", "cost", "margin"].map((k) => <span key={k}><i className="dot" style={{ background: METRIC_COLORS[k].main }} />{k[0].toUpperCase() + k.slice(1)}</span>)}
                  </div>
                </section>
                <section className="panel">
                  <h2>Revenue by region</h2>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={regions} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3}>
                        {regions.map((_: any, i: number) => <Cell key={i} fill={REGION_COLORS[i % 4]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="legend">
                    {regions.map((r: any, i: number) => <span key={r.name}><i className="dot" style={{ background: REGION_COLORS[i % 4] }} />{r.name}</span>)}
                  </div>
                </section>
              </div>

              <section className="panel">
                <h2>Region scorecard</h2>
                <div className="score" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
                  {regions.map((r: any, i: number) => {
                    const pct = r.revenue > 0 ? (r.margin / r.revenue) * 100 : 0;
                    const share = total > 0 ? (r.value / total) * 100 : 0;
                    return (
                      <div key={r.name} className="score-card" style={{ borderColor: REGION_COLORS[i % 4] }}>
                        <div className="score-top"><b>{r.name}</b><span className="pill" style={{ background: REGION_COLORS[i % 4] }}>{pct.toFixed(1)}%</span></div>
                        <div className="score-val">{formatValue(r.value, "currency")}</div>
                        <div className="bar"><div style={{ width: `${share}%`, background: REGION_COLORS[i % 4] }} /></div>
                        <small>{share.toFixed(0)}% of revenue</small>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <section className="panel chat">
              <h2>Ask MetricMind</h2>
              <div className="msgs">
                {messages.length === 0 && <div className="chips">{SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>}
                {messages.map((m, i) => (
                  <div key={i} className={`msg ${m.role === "user" ? "user" : "bot"}`}>
                    <span className="bubble">{m.content || "…"}</span>
                    {m.chart && <Chart payload={m.chart} />}
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
              {messages.length > 0 && <div className="chips">{SUGGESTIONS.slice(0, 4).map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>}
              <div className="composer">
                <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask about revenue, cost, margin..." />
                <button onClick={() => send()} disabled={loading}>Send</button>
              </div>
            </section>
          </div>
        </>
      )}

      <h1 className="title" style={{ marginTop: 24 }}>Auto dashboard</h1>
      <p className="sub">Built automatically from your uploaded CSV: metrics, dimensions, trends and a data profile.</p>
      <AutoDashboard />
    </main>
  );
}