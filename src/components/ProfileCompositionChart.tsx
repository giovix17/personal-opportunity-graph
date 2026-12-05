"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

type CompositionItem = { name: string; value: number };

const COLORS: Record<string, string> = {
  INTEREST: "#a78bfa",
  SKILL: "#34d399",
  KNOWLEDGE: "#60a5fa",
  PROBLEM: "#fb7185",
  PROJECT: "#fbbf24",
  OPPORTUNITY: "#c084fc",
  GOAL: "#f472b6",
  CURIOSITY: "#22d3ee",
};

const TYPE_LABELS: Record<string, string> = {
  INTEREST: "Interessi",
  SKILL: "Competenze",
  KNOWLEDGE: "Conoscenze",
  PROBLEM: "Problemi",
  PROJECT: "Progetti",
  OPPORTUNITY: "Opportunità",
  GOAL: "Obiettivi",
  CURIOSITY: "Curiosità",
};

export function ProfileCompositionChart({ data, total }: { data: CompositionItem[]; total: number }) {
  return (
    <>
      <div className="command-chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">
              {data.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[entry.name] || "#8884d8"}/>)}
            </Pie>
            <Tooltip
              contentStyle={{ background: "var(--card)", borderColor: "var(--border)", borderRadius: 12, color: "var(--text)", fontSize: 12 }}
              formatter={(value: number | string, name: string) => [value, TYPE_LABELS[name] || name]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="command-chart-center"><strong>{total}</strong><span>ELEMENTI</span></div>
      </div>
      <div className="command-legend">
        {data.slice(0, 5).map(item => <span key={item.name}><i style={{ background: COLORS[item.name] || "#8884d8" }}/>{TYPE_LABELS[item.name] || item.name}</span>)}
      </div>
    </>
  );
}
