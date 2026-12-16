import { useEffect, useMemo } from "react";
import { Link } from "react-router";
import {
  Activity, BookOpen, Target, BarChart2, Brain, Layers, FlaskConical,
  ChevronRight, Flame, CheckCircle2, Circle,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, CartesianGrid, ReferenceLine,
} from "recharts";
import { useTheme } from "../hooks/useTheme";
import { useTrades } from "../hooks/useTrades";
import { useRoutines } from "../hooks/useRoutines";
import { useDailyJournal } from "../hooks/useDailyJournal";
import { calculatePnL } from "../utils/tradeCalculations";
import { format, subDays, startOfMonth, isToday } from "date-fns";

// ── helpers ───────────────────────────────────────────────────────────────────

function formatINR(n: number) {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_00_00_000) return `${sign}${(abs / 1_00_00_000).toFixed(2)} Cr`;
  if (abs >= 1_00_000) return `${sign}${(abs / 1_00_000).toFixed(2)} L`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)} K`;
  return `${sign}${abs.toFixed(0)}`;
}

// ── sub-components ────────────────────────────────────────────────────────────

function KpiCard({
  label, value, sub, positive, isDark,
}: {
  label: string; value: string; sub?: string;
  positive?: boolean; isDark: boolean;
}) {
  const valueColor =
    positive === true
      ? isDark ? "text-emerald-400" : "text-emerald-600"
      : positive === false
      ? isDark ? "text-red-400" : "text-red-500"
      : isDark ? "text-white" : "text-neutral-900";

  return (
    <div className={`rounded-2xl border p-5 flex flex-col gap-3 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
      <span className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>{label}</span>
      <span className={`text-2xl font-black font-mono leading-none ${valueColor}`}>{value}</span>
      {sub && (
        <span className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>{sub}</span>
      )}
    </div>
  );
}

function SectionHeader({ title, href, isDark }: { title: string; href: string; isDark: boolean }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h2 className={`text-sm font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>{title}</h2>
      <Link to={href} className={`flex items-center gap-1 text-xs font-medium transition-colors ${isDark ? "text-zinc-500 hover:text-zinc-200" : "text-neutral-400 hover:text-neutral-700"}`}>
        View all <ChevronRight className="size-3" />
      </Link>
    </div>
  );
}

// ── Phase breakdown ───────────────────────────────────────────────────────────

function PhaseBreakdown({ trades, isDark }: { trades: import("../hooks/useTrades").Trade[]; isDark: boolean }) {
  const phases = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number; wins: number }>();
    trades.forEach(t => {
      const phase = t.phase || "Untagged";
      const pnl = calculatePnL(t) ?? 0;
      const prev = map.get(phase) ?? { pnl: 0, count: 0, wins: 0 };
      map.set(phase, { pnl: prev.pnl + pnl, count: prev.count + 1, wins: prev.wins + (pnl > 0 ? 1 : 0) });
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v, wr: v.count > 0 ? Math.round((v.wins / v.count) * 100) : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [trades]);

  if (phases.length === 0) return (
    <p className={`text-sm ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>No phase data yet.</p>
  );

  return (
    <div className="space-y-2.5">
      {phases.map(p => (
        <div key={p.name} className="flex items-center gap-2">
          <span className={`text-xs font-medium truncate flex-1 ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>{p.name}</span>
          <span className={`text-xs font-mono tabular-nums ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>{p.count}t</span>
          <span className={`text-xs font-mono tabular-nums ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>{p.wr}%</span>
          <span className={`text-xs font-mono tabular-nums w-16 text-right ${p.pnl >= 0 ? (isDark ? "text-emerald-400" : "text-emerald-600") : (isDark ? "text-red-400" : "text-red-500")}`}>
            ₹{formatINR(p.pnl)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── main component ────────────────────────────────────────────────────────────

export function Dashboard() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { trades, loadTrades } = useTrades();
  const { routines, loadRoutines } = useRoutines();
  const { entries, loadEntries } = useDailyJournal();

  useEffect(() => {
    loadTrades();
    loadRoutines();
    loadEntries();
  }, []);

  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const monthStart = startOfMonth(today);

  // ── trade metrics ──────────────────────────────────────────────────────────

  const closedTrades = useMemo(
    () => trades.filter(t => t.exitPremium != null),
    [trades]
  );

  const allPnL = useMemo(
    () =>
      closedTrades.map(t => {
        const gross = calculatePnL(t) ?? 0;
        const charges = t.charges ?? 0;
        return {
          gross,
          charges,
          pnl: gross - charges,
          date: t.exitDate || t.timestamp,
        };
      }),
    [closedTrades]
  );

  const totalGrossPnL = useMemo(() => allPnL.reduce((s, t) => s + t.gross, 0), [allPnL]);
  const totalCharges = useMemo(() => allPnL.reduce((s, t) => s + t.charges, 0), [allPnL]);
  const totalPnL = useMemo(() => allPnL.reduce((s, t) => s + t.pnl, 0), [allPnL]);

  const monthPnL = useMemo(() =>
    allPnL.filter(t => t.date && new Date(t.date) >= monthStart).reduce((s, t) => s + t.pnl, 0),
    [allPnL, monthStart]
  );
  const monthCharges = useMemo(() =>
    allPnL.filter(t => t.date && new Date(t.date) >= monthStart).reduce((s, t) => s + t.charges, 0),
    [allPnL, monthStart]
  );

  const wins = closedTrades.filter(t => ((calculatePnL(t) ?? 0) - (t.charges ?? 0)) > 0).length;
  const winRate = closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : 0;
  const avgPnL = closedTrades.length > 0 ? totalPnL / closedTrades.length : 0;


  const streak = useMemo(() => {
    const sorted = [...closedTrades].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    if (sorted.length === 0) return { count: 0, type: "none" as const };
    const firstWin = (calculatePnL(sorted[0]) ?? 0) > 0;
    let count = 0;
    for (const t of sorted) {
      if (((calculatePnL(t) ?? 0) > 0) === firstWin) count++;
      else break;
    }
    return { count, type: firstWin ? ("win" as const) : ("loss" as const) };
  }, [closedTrades]);

  const disciplineScore = useMemo(() => {
    if (closedTrades.length === 0) return null;
    const planned = closedTrades.filter(t => t.isPlanned).length;
    const noSlMod = closedTrades.filter(t => !t.slModified).length;
    const noEarlyExit = closedTrades.filter(t => !t.earlyExit).length;
    return Math.round(((planned + noSlMod + noEarlyExit) / (closedTrades.length * 3)) * 10);
  }, [closedTrades]);

  // 30-day equity curve
  const pnlTrend = useMemo(() => {
    const windowStart = subDays(today, 29);
    const beforeWindow = allPnL
      .filter(t => t.date && new Date(t.date) < windowStart)
      .reduce((s, t) => s + t.pnl, 0);

    let cumulative = beforeWindow;
    return Array.from({ length: 30 }, (_, i) => {
      const d = subDays(today, 29 - i);
      const dStr = format(d, "yyyy-MM-dd");
      const dayPnL = allPnL
        .filter(t => t.date && format(new Date(t.date), "yyyy-MM-dd") === dStr)
        .reduce((s, t) => s + t.pnl, 0);
      cumulative += dayPnL;
      return { date: dStr, label: format(d, "d MMM"), cumulative };
    });
  }, [allPnL]);

  // 12-week W/L
  const weeklyWL = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const weekEnd = subDays(today, i * 7);
      const weekStart = subDays(weekEnd, 6);
      const label = format(weekStart, "d MMM");
      const weekTrades = closedTrades.filter(t => {
        const d = new Date(t.exitDate || t.timestamp);
        return d >= weekStart && d <= weekEnd;
      });
      return {
        week: label,
        wins: weekTrades.filter(t => (calculatePnL(t) ?? 0) > 0).length,
        losses: weekTrades.filter(t => (calculatePnL(t) ?? 0) <= 0).length,
      };
    }).reverse();
  }, [closedTrades]);

  // ── routine metrics ────────────────────────────────────────────────────────

  const todayRoutineStats = useMemo(() => {
    if (routines.length === 0) return null;
    const done = routines.filter(r => r.completedDates?.[todayStr]?.status === "done").length;
    return { done, total: routines.length, pct: Math.round((done / routines.length) * 100) };
  }, [routines, todayStr]);

  const routineStreak = useMemo(() => {
    let s = 0;
    for (let i = 0; i <= 60; i++) {
      const d = format(subDays(today, i), "yyyy-MM-dd");
      if (i === 0 && !routines.some(r => r.completedDates?.[d]?.status === "done")) continue;
      if (routines.length > 0 && routines.every(r => r.completedDates?.[d]?.status === "done")) s++;
      else if (i > 0) break;
    }
    return s;
  }, [routines]);

  // ── journal metrics ────────────────────────────────────────────────────────

  const journalDatesWithEntries = useMemo(() =>
    Object.entries(entries ?? {})
      .filter(([, e]) => e.journalText?.trim())
      .map(([d]) => d),
    [entries]
  );

  const journalThisWeek = journalDatesWithEntries.filter(d => new Date(d) >= subDays(today, 6)).length;

  const journalStreak = useMemo(() => {
    let s = 0;
    for (let i = 0; i <= 60; i++) {
      const d = format(subDays(today, i), "yyyy-MM-dd");
      if (journalDatesWithEntries.includes(d)) s++;
      else if (i > 0) break;
    }
    return s;
  }, [journalDatesWithEntries]);

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(today, 6 - i);
    const dStr = format(d, "yyyy-MM-dd");
    return {
      dStr,
      label: format(d, "EEE"),
      hasEntry: journalDatesWithEntries.includes(dStr),
      isToday: isToday(d),
    };
  });

  // ── chart colors ───────────────────────────────────────────────────────────

  const chartGreen = isDark ? "#34d399" : "#10b981";
  const chartRed = isDark ? "#f87171" : "#ef4444";
  const chartMuted = isDark ? "#3f3f46" : "#e5e7eb";
  const chartText = isDark ? "#71717a" : "#9ca3af";
  const gridColor = isDark ? "#27272a" : "#f4f4f5";
  const tooltipBg = isDark ? "#18181b" : "#ffffff";
  const tooltipBorder = isDark ? "#3f3f46" : "#e5e7eb";
  const equityColor = totalPnL >= 0 ? chartGreen : chartRed;

  // ── quick links ────────────────────────────────────────────────────────────

  const quickLinks = [
    { label: "Performance", sub: "Charts & metrics", href: "/dashboard/performance-metrics", icon: BarChart2, color: "text-indigo-400" },
    { label: "Emotion", sub: "Trade psychology", href: "/dashboard/emotion-overview", icon: Brain, color: "text-violet-400" },
    { label: "Discipline", sub: "Rule adherence", href: "/dashboard/discipline-overview", icon: Target, color: "text-sky-400" },
    { label: "Setup Lab", sub: "Pattern analysis", href: "/dashboard/setup-overview", icon: Layers, color: "text-amber-400" },
    { label: "Research Lab", sub: "Session context", href: "/research-lab", icon: FlaskConical, color: "text-emerald-400" },
    { label: "Trade Entry", sub: "Log a trade", href: "/journal", icon: BookOpen, color: "text-pink-400" },
  ];

  return (
    <div className={`min-h-screen px-4 py-8 max-w-[1500px] mx-auto ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>

      {/* Header */}
      <div className="mb-10">
        <p className={`text-xs font-semibold tracking-widest uppercase mb-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
          {format(today, "EEEE, d MMMM yyyy")}
        </p>
        <h1 className={`text-3xl font-bold tracking-tight ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>
          Performance OS
        </h1>
        <p className={`text-sm mt-1 ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>
          {closedTrades.length} closed trades · {trades.length} total logged
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-10">
        <KpiCard
          label="Net P&L"
          value={`₹ ${formatINR(totalPnL)}`}
          sub={`Gross ₹${formatINR(totalGrossPnL)} · Charges ₹${formatINR(totalCharges)}`}
          positive={totalPnL >= 0}
          isDark={isDark}
        />
        <KpiCard
          label="This Month (Net)"
          value={`₹ ${formatINR(monthPnL)}`}
          sub={`${format(today, "MMMM")} · Charges ₹${formatINR(monthCharges)}`}
          positive={monthPnL >= 0}
          isDark={isDark}
        />
        <KpiCard
          label="Win Rate"
          value={`${winRate.toFixed(1)}%`}
          sub={`${wins}W / ${closedTrades.length - wins}L`}
          isDark={isDark}
        />
        <KpiCard
          label="Avg / Trade"
          value={`₹ ${formatINR(avgPnL)}`}
          sub={`${closedTrades.length} closed`}
          positive={avgPnL >= 0}
          isDark={isDark}
        />
        <KpiCard
          label="Discipline"
          value={disciplineScore !== null ? `${disciplineScore}/10` : "—"}
          sub={disciplineScore !== null
            ? disciplineScore >= 7 ? "Strong" : disciplineScore >= 5 ? "Moderate" : "Needs work"
            : "No data"}
          isDark={isDark}
        />
      </div>

      {/* Streak / today banner */}
      {(streak.count > 1 || todayRoutineStats || journalStreak > 0 || routineStreak > 0) && (
        <div className={`rounded-2xl border p-4 mb-10 flex flex-wrap items-center gap-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          {streak.count > 1 && (
            <div className="flex items-center gap-2">
              <Flame className={`size-5 ${streak.type === "win" ? "text-amber-400" : "text-red-400"}`} />
              <span className={`text-sm font-bold ${isDark ? "text-white" : "text-neutral-900"}`}>
                {streak.count}-trade {streak.type === "win" ? "win" : "loss"} streak
              </span>
            </div>
          )}
          {todayRoutineStats && (
            <div className="flex items-center gap-2">
              <Activity className={`size-4 ${isDark ? "text-sky-400" : "text-sky-600"}`} />
              <span className={`text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                Today: <span className="font-bold">{todayRoutineStats.done}/{todayRoutineStats.total}</span> routines done
                {todayRoutineStats.pct === 100 && <span className="ml-1 text-emerald-400">✓</span>}
              </span>
            </div>
          )}
          {journalStreak > 0 && (
            <div className="flex items-center gap-2">
              <BookOpen className={`size-4 ${isDark ? "text-violet-400" : "text-violet-600"}`} />
              <span className={`text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                Journal: <span className="font-bold">{journalStreak} day{journalStreak !== 1 ? "s" : ""}</span> streak
              </span>
            </div>
          )}
          {routineStreak > 0 && (
            <div className="flex items-center gap-2">
              <CheckCircle2 className={`size-4 ${isDark ? "text-emerald-400" : "text-emerald-600"}`} />
              <span className={`text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                Routines: <span className="font-bold">{routineStreak} day{routineStreak !== 1 ? "s" : ""}</span> streak
              </span>
            </div>
          )}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">

        {/* 30-day equity curve — 2 cols */}
        <div className={`lg:col-span-2 rounded-2xl border p-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          <SectionHeader title="30-Day Equity Curve" href="/dashboard/performance-metrics" isDark={isDark} />
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pnlTrend}>
                <defs>
                  <linearGradient id="dashEquityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={equityColor} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={equityColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} opacity={0.6} />
                <XAxis dataKey="label" tick={{ fill: chartText, fontSize: 10 }} stroke="transparent" tickLine={false} interval={6} />
                <YAxis tick={{ fill: chartText, fontSize: 10 }} stroke="transparent" tickLine={false} width={58}
                  tickFormatter={v => `₹${formatINR(v)}`} />
                <ReferenceLine y={0} stroke={chartMuted} strokeDasharray="4 3" strokeWidth={1} />
                <Tooltip
                  contentStyle={{ background: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: 10, fontSize: 12 }}
                  labelStyle={{ color: isDark ? "#e4e4e7" : "#171717", fontWeight: 600 }}
                  formatter={(v: number) => [`₹ ${formatINR(v)}`, "Equity"]}
                />
                <Area type="monotone" dataKey="cumulative" stroke={equityColor} strokeWidth={2}
                  fill="url(#dashEquityGrad)" dot={false} activeDot={{ r: 4, fill: equityColor }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 12-week W/L bar — 1 col */}
        <div className={`rounded-2xl border p-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          <SectionHeader title="Weekly W/L" href="/dashboard/performance-metrics" isDark={isDark} />
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyWL} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} opacity={0.6} />
                <XAxis dataKey="week" tick={{ fill: chartText, fontSize: 9 }} stroke="transparent" tickLine={false} />
                <YAxis tick={{ fill: chartText, fontSize: 10 }} stroke="transparent" tickLine={false} width={20} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: tooltipBg, border: `1px solid ${tooltipBorder}`, borderRadius: 10, fontSize: 12 }}
                  labelStyle={{ color: isDark ? "#e4e4e7" : "#171717", fontWeight: 600 }}
                />
                <Bar dataKey="wins" name="Wins" fill={chartGreen} radius={[3, 3, 0, 0]} />
                <Bar dataKey="losses" name="Losses" fill={chartRed} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">

        {/* Routines today */}
        <div className={`rounded-2xl border p-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          <SectionHeader title="Today's Routines" href="/routines" isDark={isDark} />
          {routines.length === 0 ? (
            <p className={`text-sm ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>No routines configured.</p>
          ) : (
            <div className="space-y-2">
              {routines.slice(0, 7).map(r => {
                const status = r.completedDates?.[todayStr]?.status;
                const done = status === "done";
                const partial = status === "partial";
                return (
                  <div key={r.id} className="flex items-center gap-2.5">
                    {done
                      ? <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                      : partial
                      ? <Circle className="size-4 text-amber-400 shrink-0" />
                      : <Circle className={`size-4 shrink-0 ${isDark ? "text-zinc-700" : "text-neutral-300"}`} />
                    }
                    <span className={`text-sm truncate ${done ? (isDark ? "text-zinc-300" : "text-neutral-600") : (isDark ? "text-zinc-500" : "text-neutral-400")}`}>
                      {r.intent || r.block}
                    </span>
                    {r.startTime && (
                      <span className={`text-xs ml-auto shrink-0 font-mono ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>{r.startTime}</span>
                    )}
                  </div>
                );
              })}
              {routines.length > 7 && (
                <p className={`text-xs pt-1 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>+{routines.length - 7} more</p>
              )}
            </div>
          )}
        </div>

        {/* Journal activity */}
        <div className={`rounded-2xl border p-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          <SectionHeader title="Journal Activity" href="/daily-journal" isDark={isDark} />
          <div className="flex items-end gap-2 mb-5">
            <span className={`text-3xl font-black font-mono ${isDark ? "text-white" : "text-neutral-900"}`}>{journalStreak}</span>
            <span className={`text-sm pb-0.5 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>day streak</span>
          </div>
          <div className="flex gap-1.5 mb-4">
            {last7Days.map(({ dStr, label, hasEntry, isToday: itd }) => (
              <div key={dStr} className="flex flex-col items-center gap-1.5 flex-1">
                <div className={`w-full rounded-md aspect-square transition-colors ${
                  hasEntry ? "bg-indigo-500" : isDark ? "bg-zinc-800" : "bg-neutral-100"
                } ${itd ? `ring-2 ring-indigo-400 ring-offset-1 ${isDark ? "ring-offset-zinc-950" : "ring-offset-white"}` : ""}`} />
                <span className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>{label}</span>
              </div>
            ))}
          </div>
          <p className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
            {journalThisWeek} entr{journalThisWeek === 1 ? "y" : "ies"} this week · {journalDatesWithEntries.length} total
          </p>
        </div>

        {/* Phase breakdown */}
        <div className={`rounded-2xl border p-6 ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
          <SectionHeader title="Phase Breakdown" href="/dashboard/performance-metrics" isDark={isDark} />
          <PhaseBreakdown trades={closedTrades} isDark={isDark} />
        </div>
      </div>

      {/* Quick links */}
      <div>
        <h2 className={`text-xs font-semibold tracking-widest uppercase mb-4 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Quick Access</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickLinks.map(({ label, sub, href, icon: Icon, color }) => (
            <Link key={href} to={href}
              className={`rounded-2xl border p-4 flex flex-col gap-2.5 transition-all ${
                isDark
                  ? "bg-zinc-950 border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900"
                  : "bg-white border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50"
              }`}
            >
              <Icon className={`size-5 ${color}`} />
              <div>
                <p className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>{label}</p>
                <p className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>{sub}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
