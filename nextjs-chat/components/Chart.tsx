"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from "recharts";
import { METRIC_COLORS } from "@/lib/theme";

export interface ChartPayload {
  metric: string;
  label: string;
  data: { name: string; value: number }[];
}

const PALETTE = ["#4f46e5", "#06b6d4", "#f472b6", "#f59e0b", "#10b981", "#8b5cf6"];

export default function Chart({ payload }: { payload: ChartPayload }) {
  const c = METRIC_COLORS[payload.metric] ?? METRIC_COLORS.revenue;
  const id = `g-${payload.metric}`;
  return (
    <div className="mini-chart">
      <div className="mini-chart-title" style={{ color: c.main }}>{payload.label} by group</div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={payload.data}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.to} />
              <stop offset="100%" stopColor={c.from} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip />
          <Bar dataKey="value" radius={[8, 8, 0, 0]}>
            {payload.data.map((_, i) => <Cell key={i} fill={c.main} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
