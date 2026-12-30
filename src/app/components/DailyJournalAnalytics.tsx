import { useState, useEffect, useMemo, useCallback } from "react";
import { useTheme } from "../hooks/useTheme";
import { supabase } from "../../lib/supabase";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";

// ─── Design tokens ────────────────────────────────────────────────────────────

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

// ─── Types ────────────────────────────────────────────────────────────────────

type Period = "7d" | "30d" | "90d" | "ytd" | "all";
const PERIODS: { label: string; value: Period }[] = [
  { label: "7 Days",    value: "7d"  },
  { label: "30 Days",   value: "30d" },
  { label: "90 Days",   value: "90d" },
  { label: "This Year", value: "ytd" },
  { label: "All Time",  value: "all" },
];

interface JournalDay {
  id: string;
  journal_date: string;
  day_summary: string | null;
}

interface JournalEntry {
  id: string;
  day_id: string;
  entry_time: string | null;
  title: string | null;
  content: string | null;
  created_at: string;
}

interface LightTrade {
  id: string;
  timestamp: string;
  action: string | null;
  quantity: number | null;
  entry_premium: number | null;
  exit_premium: number | null;
  charges: number | null;
  setup: string | null;
  is_planned: boolean | null;
  sl_modified: boolean | null;
  notes: string | null;
}

interface PatternReport {
  trader_archetype: string;
  executive_summary: string;
  blind_spots: { title: string; evidence: string; impact: string }[];
  a_game_triggers: { title: string; evidence: string; why_it_works: string }[];
  say_vs_do_gaps: { stated_intention: string; actual_behavior: string; date_example: string }[];
  actionable_rules: { rule: string; trigger_condition: string; expected_benefit: string }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getStartDate(period: Period): string | null {
  const now = new Date();
  if (period === "all") return null;
  if (period === "ytd") return `${now.getFullYear()}-01-01`;
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function calcNetPnl(t: LightTrade): number {
  const entry = Number(t.entry_premium || 0);
  const exit = Number(t.exit_premium || 0);
  const qty = Number(t.quantity || 0);
  const charges = Number(t.charges || 0);
  const isShort = (t.action || "").toUpperCase() === "SELL";
  const gross = isShort ? (entry - exit) * qty : (exit - entry) * qty;
  return gross - charges;
}

function formatInr(val: number): string {
  const sign = val > 0 ? "+" : val < 0 ? "-" : "";
  return `${sign}₹${Math.abs(Math.round(val)).toLocaleString("en-IN")}`;
}

function toIstDate(ts: string): string {
  return new Date(new Date(ts).getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function formatShortDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ─── Reusable UI Subcomponents ────────────────────────────────────────────────

function KpiCard({
  label, value, sub, valueColor, isDark, card, kpiVal, muted,
}: {
  label: string;
  value: string;
  sub?: string;
  valueColor?: string;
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
      <p className={`${kpiVal} ${valueColor || ""}`}>{value}</p>
      {sub && <p className={`text-xs mt-1.5 ${muted}`}>{sub}</p>}
    </div>
  );
}

function SectionHead({ children, isDark, right }: { children: React.ReactNode; isDark: boolean; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h2 className={`text-base font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
        {children}
      </h2>
      {right}
    </div>
  );
}

function ActivityBar({
  label, range, count, percent, isDark, muted, body,
}: {
  label: string;
  range: string;
  count: number;
  percent: number;
  isDark: boolean;
  muted: string;
  body: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div>
          <span className={`text-sm font-medium ${body}`}>{label}</span>
          <span className={`text-xs ml-2 ${muted}`}>{range}</span>
        </div>
        <span className={`text-xs tabular-nums ${muted}`}>
          {count} {count === 1 ? "entry" : "entries"} · {percent}%
        </span>
      </div>
      <div className={`h-1.5 rounded-full ${isDark ? "bg-zinc-800" : "bg-neutral-100"}`}>
        <div
          className="h-1.5 rounded-full bg-indigo-500/80 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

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
  if (rows.length === 0) {
    return <p className={`text-xs ${muted}`}>No entries in this period yet.</p>;
  }
  return (
    <table className="w-full">
      <thead>
        <tr className={`border-b ${divider}`}>
          {cols.map((c, idx) => (
            <th
              key={c}
              className={`text-xs font-medium pb-2 ${isDark ? "text-zinc-400" : "text-neutral-500"} ${idx !== 0 ? "text-right" : "text-left"}`}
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

// ─── Main Page ────────────────────────────────────────────────────────────────

export function DailyJournalAnalytics() {
  const s = useStyles();
  const [period, setPeriod] = useState<Period>("30d");
  const [userId, setUserId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const [days, setDays] = useState<JournalDay[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [trades, setTrades] = useState<LightTrade[]>([]);

  const [report, setReport] = useState<PatternReport | null>(null);
  const [reportMeta, setReportMeta] = useState<{ created_at: string; entries_analyzed: number; trades_analyzed: number } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id || null);
    });
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function fetchAll() {
      setLoadingData(true);
      const startDate = getStartDate(period);

      let daysQ = supabase
        .from("daily_journal_days")
        .select("id, journal_date, day_summary")
        .eq("user_id", userId)
        .order("journal_date", { ascending: true });
      if (startDate) daysQ = daysQ.gte("journal_date", startDate);

      const entriesQ = supabase
        .from("daily_journal_entries")
        .select("id, day_id, entry_time, title, content, created_at")
        .eq("user_id", userId)
        .order("entry_time", { ascending: true });

      let tradesQ = supabase
        .from("trades")
        .select("id, timestamp, action, quantity, entry_premium, exit_premium, charges, setup, is_planned, sl_modified, notes")
        .eq("user_id", userId)
        .order("timestamp", { ascending: true });
      if (startDate) tradesQ = tradesQ.gte("timestamp", `${startDate}T00:00:00+05:30`);

      const reportQ = supabase
        .from("journal_pattern_reports")
        .select("report, created_at, entries_analyzed, trades_analyzed")
        .eq("user_id", userId)
        .eq("period", period)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const [dRes, eRes, tRes, rRes] = await Promise.all([daysQ, entriesQ, tradesQ, reportQ]);
      if (cancelled) return;

      const fetchedDays = (dRes.data || []) as JournalDay[];
      const dayIds = new Set(fetchedDays.map((d) => d.id));
      const filteredEntries = ((eRes.data || []) as JournalEntry[]).filter((e) => dayIds.has(e.day_id));

      setDays(fetchedDays);
      setEntries(filteredEntries);
      setTrades((tRes.data || []) as LightTrade[]);

      if (rRes.data?.report) {
        setReport(rRes.data.report as PatternReport);
        setReportMeta({
          created_at: rRes.data.created_at,
          entries_analyzed: rRes.data.entries_analyzed,
          trades_analyzed: rRes.data.trades_analyzed,
        });
      } else {
        setReport(null);
        setReportMeta(null);
      }
      setLoadingData(false);
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, [userId, period]);

  const handleRunPatternScan = useCallback(async () => {
    if (!userId || analyzing) return;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await fetch("/api/analyze-journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, period }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Analysis failed");
      setReport(json.report as PatternReport);
      setReportMeta({
        created_at: json.created_at,
        entries_analyzed: json.entries_analyzed,
        trades_analyzed: json.trades_analyzed,
      });
    } catch (err: any) {
      setAnalyzeError(err.message || "Could not run pattern scan.");
    } finally {
      setAnalyzing(false);
    }
  }, [userId, period, analyzing]);

  const metrics = useMemo(() => {
    const dayMap = new Map<string, JournalDay>();
    days.forEach((d) => dayMap.set(d.id, d));

    const entriesByDate = new Map<string, JournalEntry[]>();
    entries.forEach((e) => {
      const d = dayMap.get(e.day_id);
      if (!d) return;
      const list = entriesByDate.get(d.journal_date) || [];
      list.push(e);
      entriesByDate.set(d.journal_date, list);
    });

    const tradesByDate = new Map<string, LightTrade[]>();
    trades.forEach((t) => {
      const dt = toIstDate(t.timestamp);
      const list = tradesByDate.get(dt) || [];
      list.push(t);
      tradesByDate.set(dt, list);
    });

    const journaledDates = Array.from(entriesByDate.keys()).sort();
    const totalEntries = entries.length;
    const avgPerDay = journaledDates.length > 0 ? (totalEntries / journaledDates.length).toFixed(1) : "0.0";

    let longestStreak = 0;
    let cur = 0;
    let prevDate: Date | null = null;
    journaledDates.forEach((ds) => {
      const d = new Date(`${ds}T00:00:00`);
      if (prevDate) {
        const diffDays = Math.round((d.getTime() - prevDate.getTime()) / 86400000);
        cur = diffDays === 1 ? cur + 1 : 1;
      } else {
        cur = 1;
      }
      if (cur > longestStreak) longestStreak = cur;
      prevDate = d;
    });

    let preMarketPnl = 0;
    let preMarketDays = 0;
    let coldStartPnl = 0;
    let coldStartDays = 0;

    tradesByDate.forEach((dayTrades, dt) => {
      const dayPnl = dayTrades.reduce((acc, t) => acc + calcNetPnl(t), 0);
      const dayEntries = entriesByDate.get(dt) || [];
      const hasPreMarket = dayEntries.some((e) => (e.entry_time || "12:00:00") < "09:15:00");
      if (hasPreMarket) {
        preMarketPnl += dayPnl;
        preMarketDays += 1;
      } else {
        coldStartPnl += dayPnl;
        coldStartDays += 1;
      }
    });

    const annotatedTrades = trades.filter((t) => t.notes && t.notes !== "EMPTY").length;
    const annotationRate = trades.length > 0 ? Math.round((annotatedTrades / trades.length) * 100) : 0;

    const blocks = [
      { label: "Pre-Market",   range: "05:00 – 09:15", count: 0 },
      { label: "Market Hours", range: "09:15 – 15:30", count: 0 },
      { label: "Post Market",  range: "15:30 – 17:30", count: 0 },
      { label: "Evening",      range: "17:30 – 21:30", count: 0 },
      { label: "Night",        range: "21:30 – 05:00", count: 0 },
    ];
    entries.forEach((e) => {
      const t = e.entry_time || "12:00:00";
      if (t >= "05:00:00" && t < "09:15:00") blocks[0].count++;
      else if (t >= "09:15:00" && t < "15:30:00") blocks[1].count++;
      else if (t >= "15:30:00" && t < "17:30:00") blocks[2].count++;
      else if (t >= "17:30:00" && t < "21:30:00") blocks[3].count++;
      else blocks[4].count++;
    });
    const timeBlocks = blocks.map((b) => ({
      ...b,
      percent: totalEntries > 0 ? Math.round((b.count / totalEntries) * 100) : 0,
    }));

    const titleCounts = new Map<string, number>();
    entries.forEach((e) => {
      const key = (e.title || "").trim() || "Untitled";
      titleCounts.set(key, (titleCounts.get(key) || 0) + 1);
    });
    const commonTitles = Array.from(titleCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([title, count]) => [title, String(count)]);

    const charsByDate = new Map<string, number>();
    entriesByDate.forEach((list, dt) => {
      const totalChars = list.reduce((sum, e) => sum + (e.content?.length || 0), 0);
      charsByDate.set(dt, totalChars);
    });
    const longestReflections = Array.from(charsByDate.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([dt, chars]) => [formatShortDate(dt), `${chars.toLocaleString()} chars`]);

    const mostReflectiveDays = Array.from(entriesByDate.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 5)
      .map(([dt, list]) => [formatShortDate(dt), `${list.length} ${list.length === 1 ? "entry" : "entries"}`]);

    const trendSeries = journaledDates.map((dt) => ({
      label: formatShortDate(dt),
      value: entriesByDate.get(dt)?.length || 0,
    }));

    return {
      daysJournaled: journaledDates.length,
      totalEntries,
      avgPerDay,
      longestStreak,
      preMarketAvg: preMarketDays > 0 ? preMarketPnl / preMarketDays : 0,
      preMarketDays,
      coldStartAvg: coldStartDays > 0 ? coldStartPnl / coldStartDays : 0,
      coldStartDays,
      annotationRate,
      annotatedTrades,
      totalTrades: trades.length,
      timeBlocks,
      commonTitles,
      longestReflections,
      mostReflectiveDays,
      trendSeries,
    };
  }, [days, entries, trades]);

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
              Behavioral pattern recognition across your daily reflections and trade execution logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className={`flex gap-1 rounded-xl border p-1 ${s.isDark ? "border-zinc-800 bg-zinc-900" : "border-neutral-200 bg-white"}`}>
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
        </div>

        {/* ── Section 1: Behavioral & Consistency KPIs ─────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Days Journaled"
            value={loadingData ? "—" : String(metrics.daysJournaled)}
            sub={`${metrics.totalEntries} total entries`}
          />
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Avg Entries / Day"
            value={loadingData ? "—" : metrics.avgPerDay}
            sub={`Best streak: ${metrics.longestStreak}d`}
          />
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Pre-Market Prep Avg"
            value={loadingData ? "—" : formatInr(metrics.preMarketAvg)}
            valueColor={metrics.preMarketAvg >= 0 ? "text-emerald-500" : "text-rose-500"}
            sub={`${metrics.preMarketDays} pre-9:15 days`}
          />
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Cold-Start Day Avg"
            value={loadingData ? "—" : formatInr(metrics.coldStartAvg)}
            valueColor={metrics.coldStartAvg >= 0 ? "text-emerald-500" : "text-rose-500"}
            sub={`${metrics.coldStartDays} unprepped days`}
          />
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Trade Note Rate"
            value={loadingData ? "—" : `${metrics.annotationRate}%`}
            sub={`${metrics.annotatedTrades}/${metrics.totalTrades} trades noted`}
          />
          <KpiCard
            isDark={s.isDark} card={s.card} kpiVal={s.kpiVal} muted={s.muted}
            label="Longest Streak"
            value={loadingData ? "—" : `${metrics.longestStreak}d`}
            sub="Consecutive journal days"
          />
        </div>

        {/* ── Section 2: Gemini Pattern Recognition Engine ─────────────────── */}
        <div className={`${s.card} mb-8`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className={`text-lg font-semibold ${s.heading}`}>
                  Behavioral Pattern Recognition & Actionable Insights
                </h2>
                {report?.trader_archetype && (
                  <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                    {report.trader_archetype}
                  </span>
                )}
              </div>
              <p className={`text-xs mt-1 ${s.muted}`}>
                {reportMeta
                  ? `Last scanned ${new Date(reportMeta.created_at).toLocaleString()} · ${reportMeta.entries_analyzed} journal entries & ${reportMeta.trades_analyzed} trades analyzed`
                  : "Reads your daily entries, trade notes, emotions, and execution logs to surface hidden habits."}
              </p>
            </div>

            <button
              onClick={handleRunPatternScan}
              disabled={analyzing || loadingData}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all self-start sm:self-auto ${
                analyzing || loadingData
                  ? "bg-indigo-500/40 text-white/70 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
              }`}
            >
              {analyzing ? "Scanning Entries & Trades..." : report ? "Re-Scan Patterns" : "Run Pattern Scan"}
            </button>
          </div>

          {analyzeError && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
              {analyzeError}
            </div>
          )}

          {!report && !analyzing && (
            <div className={`${s.inner} text-center py-10`}>
              <p className={`text-sm font-medium ${s.body}`}>
                No pattern report generated for this period yet.
              </p>
              <p className={`text-xs mt-1 max-w-md mx-auto ${s.muted}`}>
                Click <strong>Run Pattern Scan</strong> to cross-analyze your journal entries, trade notes, emotional states, and SL behavior.
              </p>
            </div>
          )}

          {report && (
            <div className="space-y-6">
              <div className={`${s.inner} border-l-4 border-l-indigo-500`}>
                <p className={`text-xs font-semibold uppercase tracking-wider text-indigo-400 mb-1`}>
                  Core Diagnostic
                </p>
                <p className={`text-sm leading-relaxed ${s.body}`}>{report.executive_summary}</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className={s.inner}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-400 mb-3">
                    Blind Spots & Leak Patterns
                  </h3>
                  <div className="space-y-4">
                    {report.blind_spots.map((b, i) => (
                      <div key={i} className={`pb-3 border-b last:border-b-0 last:pb-0 ${s.divider}`}>
                        <p className={`text-sm font-semibold ${s.heading}`}>{b.title}</p>
                        <p className={`text-xs mt-1 leading-relaxed ${s.body}`}>{b.evidence}</p>
                        <p className="text-xs mt-1 text-rose-400/90">{b.impact}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={s.inner}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-3">
                    Say vs. Do Contradictions
                  </h3>
                  <div className="space-y-4">
                    {report.say_vs_do_gaps.map((g, i) => (
                      <div key={i} className={`pb-3 border-b last:border-b-0 last:pb-0 ${s.divider}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-amber-400">{g.date_example}</span>
                        </div>
                        <p className={`text-xs mt-1 ${s.muted}`}>
                          <strong className={s.body}>Wrote:</strong> {g.stated_intention}
                        </p>
                        <p className={`text-xs mt-1 ${s.muted}`}>
                          <strong className={s.body}>Did:</strong> {g.actual_behavior}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={s.inner}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">
                    Your A-Game Conditions
                  </h3>
                  <div className="space-y-4">
                    {report.a_game_triggers.map((a, i) => (
                      <div key={i} className={`pb-3 border-b last:border-b-0 last:pb-0 ${s.divider}`}>
                        <p className={`text-sm font-semibold ${s.heading}`}>{a.title}</p>
                        <p className={`text-xs mt-1 leading-relaxed ${s.body}`}>{a.evidence}</p>
                        <p className="text-xs mt-1 text-emerald-400/90">{a.why_it_works}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h3 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${s.muted}`}>
                  Actionable Rules to Apply Next Session
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {report.actionable_rules.map((r, i) => (
                    <div
                      key={i}
                      className={`rounded-xl border p-4 ${
                        s.isDark ? "bg-indigo-950/20 border-indigo-500/30" : "bg-indigo-50/50 border-indigo-200"
                      }`}
                    >
                      <p className={`text-sm font-semibold ${s.heading}`}>
                        {i + 1}. {r.rule}
                      </p>
                      <p className={`text-xs mt-1.5 ${s.body}`}>
                        <span className="font-medium">When:</span> {r.trigger_condition}
                      </p>
                      <p className={`text-xs mt-1 ${s.muted}`}>
                        <span className="font-medium">Why:</span> {r.expected_benefit}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Section 3: Journaling Timing & Consistency Trend ─────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Journaling Timing (IST)</SectionHead>
            <div className="space-y-4">
              {metrics.timeBlocks.map((b) => (
                <ActivityBar
                  key={b.label}
                  label={b.label}
                  range={b.range}
                  count={b.count}
                  percent={b.percent}
                  isDark={s.isDark}
                  muted={s.muted}
                  body={s.body}
                />
              ))}
            </div>
          </div>

          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Entries Per Journaled Day</SectionHead>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={metrics.trendSeries} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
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
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#6366f1"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Section 4: Reflection Activity Tables ────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className={s.card}>
            <SectionHead isDark={s.isDark}>Most Common Titles</SectionHead>
            <RankedTable
              cols={["Title", "Count"]}
              rows={metrics.commonTitles}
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
              rows={metrics.longestReflections}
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
              rows={metrics.mostReflectiveDays}
              isDark={s.isDark}
              divider={s.divider}
              body={s.body}
              muted={s.muted}
            />
          </div>
        </div>

      </div>
    </div>
  );
}
