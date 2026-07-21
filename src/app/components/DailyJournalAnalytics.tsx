import { useState } from "react";
import { useTheme } from "../hooks/useTheme";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";

// ─── Design tokens (mirrors Routine Analytics) ────────────────────────────────

function useStyles() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  return {
    isDark,
    page:    isDark ? "bg-zinc-950" : "bg-neutral-50",
    card:    `rounded-2xl border p-6 ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`,
    inner:   `rounded-xl border p-4 ${isDark ? "bg-zinc-800/40 border-zinc-700" : "bg-neutral-50 border-neutral-200"}`,
    heading: `font-semibold ${isDark ? "text-white" : "text-neutral-900"}`,
    muted:   isDark ? "text-zinc-500" : "text-neutral-400",
    body:    isDark ? "text-zinc-300" : "text-neutral-700",
    label:   `text-xs font-medium uppercase tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`,
    kpiVal:  `text-3xl font-bold tabular-nums ${isDark ? "text-white" : "text-neutral-900"}`,
    grid:    isDark ? "#27272a" : "#e5e7eb",
    stroke:  isDark ? "#52525b" : "#d1d5db",
    axis:    isDark ? "#71717a" : "#9ca3af",
    divider: isDark ? "border-zinc-800" : "border-neutral-100",
  };
}

// ─── Period selector ──────────────────────────────────────────────────────────

type Period = "7d" | "30d" | "90d" | "ytd" | "all";
const PERIODS: { label: string; value: Period }[] = [
  { label: "7 Days",    value: "7d"  },
  { label: "30 Days",   value: "30d" },
  { label: "90 Days",   value: "90d" },
  { label: "This Year", value: "ytd" },
  { label: "All Time",  value: "all" },
];

// ─── KPI card ─────────────────────────────────────────────────────────────────

function KpiCard({
  label, value, sub, isDark, card, kpiVal, muted,
}: {
  label: string;
  value: string;
  sub?: string;
  isDark: boolean;
  card: string;
  kpiVal: string;
  muted: string;
}) {
  return (
    <div className={card}>
      <p className={`text-xs font-medium mb-2 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
        {label}
      </p>
      <p className={kpiVal}>{value}</p>
      {sub && <p className={`text-xs mt-1.5 ${muted}`}>{sub}</p>}
    </div>
  );
}

// ─── Section heading ──────────────────────────────────────────────────────────

function SectionHead({ children, isDark }: { children: React.ReactNode; isDark: boolean }) {
  return (
    <h2 className={`text-base font-semibold mb-5 ${isDark ? "text-white" : "text-neutral-900"}`}>
      {children}
    </h2>
  );
}

// ─── Horizontal bar (time-of-day distribution) ────────────────────────────────

function ActivityBar({
  label, count, percent, isDark, muted, body,
}: {
  label: string;
  count: number;
  percent: number;
  isDark: boolean;
  muted: string;
  body: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-sm font-medium ${body}`}>{label}</span>
        <span className={`text-xs tabular-nums ${muted}`}>
          {count} {count === 1 ? "entry" : "entries"} · {percent}%
        </span>
      </div>
      <div className={`h-1.5 rounded-full ${isDark ? "bg-zinc-800" : "bg-neutral-100"}`}>
        <div
          className="h-1.5 rounded-full bg-indigo-500/70 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// ─── Simple ranked table ──────────────────────────────────────────────────────

function RankedTable({
  rows, cols, isDark, divider, body, muted,
}: {
  rows: string[][];
  cols: string[];
  isDark: boolean;
  divider: string;
  body: string;
  muted: string;
}) {
  return (
    <table className="w-full">
      <thead>
        <tr className={`border-b ${divider}`}>
          {cols.map((c) => (
            <th
              key={c}
              className={`text-left text-xs font-medium pb-2 ${isDark ? "text-zinc-400" : "text-neutral-500"} ${c !== cols[0] ? "text-right" : ""}`}
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className={`border-b last:border-b-0 ${divider}`}>
            {row.map((cell, j) => (
              <td
                key={j}
                className={`py-2.5 text-sm ${j === 0 ? `${body} font-medium` : `${muted} text-right tabular-nums`}`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_KPI = {
  daysJournaled: "22",
  totalEntries: "61",
  avgPerDay: "2.8",
  currentStreak: "5d",
  longestStreak: "11d",
  mostActiveDay: "Wednesday",
};

const MOCK_TIME_BLOCKS = [
  { label: "Morning",      range: "05:00 – 09:30", count: 18, percent: 30 },
  { label: "Market Hours", range: "09:30 – 15:30", count: 22, percent: 36 },
  { label: "Post Market",  range: "15:30 – 17:00", count: 11, percent: 18 },
  { label: "Evening",      range: "17:00 – 21:00", count:  7, percent: 11 },
  { label: "Night",        range: "21:00 – 05:00", count:  3, percent:  5 },
];

const MOCK_COMMON_TITLES = [
  ["Market Open",      "14"],
  ["Pre-Market",       "9"],
  ["Trade Review",     "8"],
  ["EOD Reflection",   "7"],
  ["Untitled",         "23"],
];

const MOCK_LONGEST = [
  ["June 17",   "1,840 chars"],
  ["June 12",   "1,610 chars"],
  ["May 29",    "1,390 chars"],
  ["June 3",    "1,210 chars"],
  ["June 22",     "980 chars"],
];

const MOCK_REFLECTIVE_DAYS = [
  ["June 17",   "5 entries"],
  ["June 8",    "4 entries"],
  ["June 22",   "4 entries"],
  ["May 31",    "3 entries"],
  ["June 14",   "3 entries"],
];

function getMockTrend(period: Period) {
  const bases: Record<Period, { label: string; value: number }[]> = {
    "7d": [
      { label: "Jun 22", value: 3 },
      { label: "Jun 23", value: 2 },
      { label: "Jun 24", value: 0 },
      { label: "Jun 25", value: 4 },
      { label: "Jun 26", value: 2 },
      { label: "Jun 27", value: 3 },
      { label: "Jun 28", value: 1 },
    ],
    "30d": [
      { label: "Jun 1",  value: 2 },
      { label: "Jun 4",  value: 3 },
      { label: "Jun 7",  value: 1 },
      { label: "Jun 10", value: 4 },
      { label: "Jun 13", value: 2 },
      { label: "Jun 16", value: 5 },
      { label: "Jun 19", value: 2 },
      { label: "Jun 22", value: 3 },
      { label: "Jun 25", value: 1 },
      { label: "Jun 28", value: 2 },
    ],
    "90d": [
      { label: "Apr W1", value: 12 },
      { label: "Apr W2", value: 9  },
      { label: "Apr W3", value: 14 },
      { label: "Apr W4", value: 8  },
      { label: "May W1", value: 11 },
      { label: "May W2", value: 15 },
      { label: "May W3", value: 10 },
      { label: "May W4", value: 13 },
      { label: "Jun W1", value: 17 },
      { label: "Jun W2", value: 14 },
      { label: "Jun W3", value: 12 },
      { label: "Jun W4", value: 9  },
    ],
    "ytd": [
      { label: "Jan", value: 28 },
      { label: "Feb", value: 22 },
      { label: "Mar", value: 35 },
      { label: "Apr", value: 30 },
      { label: "May", value: 41 },
      { label: "Jun", value: 38 },
    ],
    "all": [
      { label: "2024 Q3", value: 45 },
      { label: "2024 Q4", value: 62 },
      { label: "2025 Q1", value: 78 },
      { label: "2025 Q2", value: 91 },
      { label: "2025 Q3", value: 83 },
      { label: "2025 Q4", value: 99 },
      { label: "2026 Q1", value: 110 },
      { label: "2026 Q2", value: 94 },
    ],
  };
  return bases[period];
}

const MOCK_INSIGHTS = [
  "You journaled on 22 of the last 30 days.",
  "Most entries occur after market close (Market Hours and Post Market combined account for 54% of entries).",
  "\"Market Open\" is your most common journal title.",
  "June 17 was your most reflective day with 5 entries.",
  "Your longest journaling streak was 11 consecutive days in May.",
  "Wednesday is your most active day — you average 3.2 entries.",
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export function DailyJournalAnalytics() {
  const s = useStyles();
  const [period, setPeriod] = useState<Period>("30d");
  const trendData = getMockTrend(period);

  const trendLabel = period === "7d" || period === "30d" ? "Entries Per Day"
    : period === "90d" ? "Entries Per Week"
    : "Entries Per Month";

  return (
    <div className={`min-h-screen ${s.page}`}>
      <div className="max-w-[1500px] mx-auto px-4 py-8">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between mb-8">
          <div>
            <h1 className={`text-3xl font-bold tracking-tight ${s.heading}`}>
              Daily Journal Analytics
            </h1>
            <p className={`text-sm mt-1 ${s.isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Journaling patterns, consistency trends, and reflection activity.
            </p>
          </div>

          {/* Period filter */}
          <div className={`flex gap-1 rounded-xl border p-1 self-start lg:self-auto ${s.isDark ? "border-zinc-800 bg-zinc-900" : "border-neutral-200 bg-white"}`}>
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  period === p.value
                    ? s.isDark ? "bg-zinc-700 text-white" : "bg-neutral-900 text-white"
                    : s.isDark ? "text-zinc-400 hover:text-zinc-200" : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Section 1: Overview KPIs ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Days Journaled"   value={MOCK_KPI.daysJournaled} sub="Last 30 days" />
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Total Entries"    value={MOCK_KPI.totalEntries}  sub="Last 30 days" />
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Avg Entries / Day" value={MOCK_KPI.avgPerDay}   sub="On journaled days" />
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Current Streak"  value={MOCK_KPI.currentStreak} sub="Consecutive days" />
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Longest Streak"  value={MOCK_KPI.longestStreak} sub="All time" />
          <KpiCard isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Most Active Day" value={MOCK_KPI.mostActiveDay} sub="By entry count" />
        </div>

        {/* ── Section 2: Journaling Patterns ───────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Time-of-day distribution */}
          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Journaling Patterns</SectionHead>
            <div className="space-y-4">
              {MOCK_TIME_BLOCKS.map((b) => (
                <ActivityBar
                  key={b.label}
                  label={b.label}
                  count={b.count}
                  percent={b.percent}
                  isDark={s.isDark}
                  muted={s.muted}
                  body={s.body}
                />
              ))}
            </div>
          </div>

          {/* Most active hour + time block details */}
          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Time Block Detail</SectionHead>
            <div className={`${s.inner} mb-5`}>
              <p className={`text-xs font-medium mb-1 ${s.muted}`}>Most Active Hour</p>
              <p className={`text-2xl font-bold ${s.isDark ? "text-white" : "text-neutral-900"}`}>
                09:30 – 10:30
              </p>
              <p className={`text-xs mt-1 ${s.muted}`}>22% of all entries logged in this window</p>
            </div>

            <div className="space-y-3">
              {MOCK_TIME_BLOCKS.map((b) => (
                <div key={b.label} className="flex items-center justify-between">
                  <div>
                    <span className={`text-sm font-medium ${s.body}`}>{b.label}</span>
                    <span className={`text-xs ml-2 ${s.muted}`}>{b.range}</span>
                  </div>
                  <span className={`text-sm tabular-nums font-medium ${s.isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                    {b.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Section 3: Reflection Activity ───────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Most Common Titles</SectionHead>
            <RankedTable
              cols={["Title", "Count"]}
              rows={MOCK_COMMON_TITLES}
              isDark={s.isDark}
              divider={s.divider}
              body={s.body}
              muted={s.muted}
            />
          </div>

          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Longest Reflections</SectionHead>
            <RankedTable
              cols={["Date", "Length"]}
              rows={MOCK_LONGEST}
              isDark={s.isDark}
              divider={s.divider}
              body={s.body}
              muted={s.muted}
            />
          </div>

          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Most Reflective Days</SectionHead>
            <RankedTable
              cols={["Date", "Entries"]}
              rows={MOCK_REFLECTIVE_DAYS}
              isDark={s.isDark}
              divider={s.divider}
              body={s.body}
              muted={s.muted}
            />
          </div>
        </div>

        {/* ── Section 4: Consistency Trend ─────────────────────────────────── */}
        <div className={`${s.card} mb-8`}>
          <SectionHead isDark={s.isDark}>Journaling Consistency</SectionHead>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={s.grid} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: s.axis }}
                tickLine={false}
                axisLine={{ stroke: s.stroke }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: s.axis }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: s.isDark ? "#18181b" : "#fff",
                  border: `1px solid ${s.isDark ? "#3f3f46" : "#e5e7eb"}`,
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(v) => [v, trendLabel]}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#6366f1"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
          <p className={`text-xs mt-3 ${s.muted}`}>{trendLabel} — mock data</p>
        </div>

        {/* ── Section 5: Insights ───────────────────────────────────────────── */}
        <div className={s.card}>
          <SectionHead isDark={s.isDark}>Insights</SectionHead>
          <div className="space-y-3">
            {MOCK_INSIGHTS.map((insight, i) => (
              <div
                key={i}
                className={`flex items-start gap-3 rounded-xl px-4 py-3 ${
                  s.isDark ? "bg-zinc-800/40 border border-zinc-800" : "bg-neutral-50 border border-neutral-100"
                }`}
              >
                <span className={`mt-0.5 size-1.5 rounded-full flex-shrink-0 bg-indigo-500`} />
                <p className={`text-sm leading-relaxed ${s.body}`}>{insight}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
