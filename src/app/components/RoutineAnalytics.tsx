import { useEffect, useState, useMemo } from "react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useRoutines } from "../hooks/useRoutines";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { ChevronDown, ChevronUp, ArrowUp, ArrowDown, Minus } from "lucide-react";
import {
  AnalyticsPeriod,
  getDateRange,
  calculateOverallMetrics,
  calculateRoutinePerformance,
  calculateFailureAnalysis,
  calculateRoutineFailureBreakdown,
  calculateInsights,
  calculateTrendData,
  RoutinePerformance,
} from "../../utils/routineAnalytics";

// ─── Shared style helpers ─────────────────────────────────────────────────────

function useStyles() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  return {
    isDark,
    card: `rounded-2xl border p-6 ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`,
    cardInner: `rounded-xl border p-4 ${isDark ? "bg-zinc-800/50 border-zinc-700" : "bg-neutral-50 border-neutral-200"}`,
    heading: `font-semibold ${isDark ? "text-white" : "text-neutral-900"}`,
    muted: isDark ? "text-zinc-500" : "text-neutral-400",
    label: `text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`,
    value: `font-bold tabular-nums ${isDark ? "text-white" : "text-neutral-900"}`,
    grid: isDark ? "#27272a" : "#e5e7eb",
    stroke: isDark ? "#52525b" : "#d1d5db",
    axisColor: isDark ? "#71717a" : "#9ca3af",
  };
}

// ─── Period filter ────────────────────────────────────────────────────────────

const PERIODS: { label: string; value: AnalyticsPeriod }[] = [
  { label: "7 Days",   value: "7d"  },
  { label: "30 Days",  value: "30d" },
  { label: "90 Days",  value: "90d" },
  { label: "This Year",value: "ytd" },
  { label: "All Time", value: "all" },
];

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-zinc-800/60 ${className ?? "h-8 w-full"}`} />
  );
}

// ─── Delta badge ──────────────────────────────────────────────────────────────

function DeltaBadge({ delta, suffix = "pts" }: { delta: number; suffix?: string }) {
  if (delta === 0) return <span className="flex items-center gap-0.5 text-xs text-zinc-500"><Minus className="size-3" />0</span>;
  const pos = delta > 0;
  return (
    <span className={`flex items-center gap-0.5 text-xs font-medium ${pos ? "text-emerald-400" : "text-red-400"}`}>
      {pos ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {Math.abs(delta)}{suffix}
    </span>
  );
}

// ─── Health score colour ──────────────────────────────────────────────────────

function healthColor(score: number) {
  if (score >= 80) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-red-400";
}

// ─── KPI card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string;
  sub?: React.ReactNode;
  loading?: boolean;
  isDark: boolean;
}

function KpiCard({ label, value, sub, loading, isDark }: KpiCardProps) {
  const card = `rounded-2xl border p-5 ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`;
  return (
    <div className={card}>
      <p className={`text-xs font-medium mb-2 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>{label}</p>
      {loading ? (
        <Skeleton className="h-9 w-24" />
      ) : (
        <p className={`text-3xl font-bold tabular-nums ${isDark ? "text-white" : "text-neutral-900"}`}>{value}</p>
      )}
      {sub && <div className="mt-1.5">{sub}</div>}
    </div>
  );
}

// ─── Horizontal reason bar ────────────────────────────────────────────────────

function ReasonBar({ reason, count, percent, isDark }: { reason: string; count: number; percent: number; isDark: boolean }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm truncate flex-1 mr-3 ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>{reason}</span>
        <span className={`text-xs tabular-nums flex-shrink-0 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
          {count} · {percent}%
        </span>
      </div>
      <div className={`h-1.5 rounded-full ${isDark ? "bg-zinc-800" : "bg-neutral-100"}`}>
        <div
          className="h-1.5 rounded-full bg-red-500/70"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// ─── Sortable performance table ───────────────────────────────────────────────

type SortKey = "healthScore" | "donePercent" | "missedPercent" | "currentStreak" | "longestStreak";

function PerformanceTable({ rows, isDark, loading }: { rows: RoutinePerformance[]; isDark: boolean; loading: boolean }) {
  const [sortKey, setSortKey] = useState<SortKey>("healthScore");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => {
      const d = a[sortKey] < b[sortKey] ? -1 : a[sortKey] > b[sortKey] ? 1 : 0;
      return sortDir === "desc" ? -d : d;
    });
  }, [rows, sortKey, sortDir]);

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const th = `text-xs font-medium px-3 py-2.5 text-left cursor-pointer select-none whitespace-nowrap ${isDark ? "text-zinc-400 hover:text-zinc-200" : "text-neutral-500 hover:text-neutral-800"}`;
  const tdBase = `text-sm px-3 py-3 tabular-nums`;
  const tdText = isDark ? "text-zinc-300" : "text-neutral-700";

  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    );
  }

  if (rows.length === 0) {
    return <p className={`p-6 text-sm ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>No routine data yet.</p>;
  }

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey === k ? (
      sortDir === "desc" ? <ChevronDown className="size-3 inline ml-0.5" /> : <ChevronUp className="size-3 inline ml-0.5" />
    ) : null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[700px]">
        <thead>
          <tr className={`border-b ${isDark ? "border-zinc-800" : "border-neutral-100"}`}>
            <th className={`${th} w-48`}>Routine</th>
            <th className={th} onClick={() => handleSort("healthScore")}>Health <SortIcon k="healthScore" /></th>
            <th className={th} onClick={() => handleSort("donePercent")}>Done % <SortIcon k="donePercent" /></th>
            <th className={`${th}`}>Partial %</th>
            <th className={th} onClick={() => handleSort("missedPercent")}>Missed % <SortIcon k="missedPercent" /></th>
            <th className={th} onClick={() => handleSort("currentStreak")}>Streak <SortIcon k="currentStreak" /></th>
            <th className={th} onClick={() => handleSort("longestStreak")}>Best <SortIcon k="longestStreak" /></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.routineId} className={`border-b last:border-b-0 ${isDark ? "border-zinc-800/60 hover:bg-zinc-800/30" : "border-neutral-100 hover:bg-neutral-50"}`}>
              <td className={`${tdBase} ${tdText} font-medium`}>{r.routineName}</td>
              <td className={`${tdBase} font-bold ${healthColor(r.healthScore)}`}>{r.healthScore}</td>
              <td className={`${tdBase} text-emerald-400`}>{r.donePercent}%</td>
              <td className={`${tdBase} text-amber-400`}>{r.partialPercent}%</td>
              <td className={`${tdBase} text-red-400`}>{r.missedPercent}%</td>
              <td className={`${tdBase} ${tdText}`}>{r.currentStreak}d</td>
              <td className={`${tdBase} ${tdText}`}>{r.longestStreak}d</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Failure breakdown card ───────────────────────────────────────────────────

function FailureCard({ routineName, totalMisses, reasons, isDark }: {
  routineName: string;
  totalMisses: number;
  reasons: Array<{ reason: string; count: number }>;
  isDark: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`rounded-xl border ${isDark ? "border-zinc-800 bg-zinc-800/30" : "border-neutral-200 bg-neutral-50"}`}>
      <button
        className="w-full flex items-center justify-between px-4 py-3"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-3">
          <span className={`text-sm font-medium ${isDark ? "text-white" : "text-neutral-900"}`}>{routineName}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full ${isDark ? "bg-zinc-700 text-zinc-300" : "bg-neutral-200 text-neutral-600"}`}>
            {totalMisses} {totalMisses === 1 ? "miss" : "misses"}
          </span>
        </div>
        {expanded
          ? <ChevronUp className={`size-4 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
          : <ChevronDown className={`size-4 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
        }
      </button>
      {expanded && (
        <div className={`px-4 pb-4 border-t ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
          <div className="pt-3 space-y-2">
            {reasons.map((r) => (
              <div key={r.reason} className="flex items-center justify-between">
                <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>{r.reason}</span>
                <span className={`text-xs tabular-nums font-medium ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>{r.count}</span>
              </div>
            ))}
            {reasons.length === 0 && (
              <p className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>No reasons recorded.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function RoutineAnalytics() {
  const { isDark, card, heading, muted, label, axisColor, grid, stroke } = useStyles();
  const { user, loading, isReady } = useAuth();

  const routines = useRoutines((s) => s.routines);
  const loadRoutines = useRoutines((s) => s.loadRoutines);
  const [isLoaded, setIsLoaded] = useState(false);
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");

  useEffect(() => {
    async function load() {
      if (!loading && user && isReady) {
        await loadRoutines();
        setIsLoaded(true);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, isReady]);

  const range = useMemo(
    () => getDateRange(period, routines),
    [period, routines],
  );

  const metrics       = useMemo(() => isLoaded ? calculateOverallMetrics(routines, range)             : null, [routines, range, isLoaded]);
  const perfRows      = useMemo(() => isLoaded ? calculateRoutinePerformance(routines, range)          : [], [routines, range, isLoaded]);
  const failAnalysis  = useMemo(() => isLoaded ? calculateFailureAnalysis(routines, range)             : null, [routines, range, isLoaded]);
  const failBreakdown = useMemo(() => isLoaded ? calculateRoutineFailureBreakdown(routines, range)     : [], [routines, range, isLoaded]);
  const insights      = useMemo(() => isLoaded ? calculateInsights(routines, range)                    : null, [routines, range, isLoaded]);
  const trendData     = useMemo(() => isLoaded ? calculateTrendData(routines, range)                   : [], [routines, range, isLoaded]);

  const hasData = isLoaded && routines.length > 0 && perfRows.some((p) => p.totalRecorded > 0);

  const sectionHead = `text-base font-semibold mb-5 ${isDark ? "text-white" : "text-neutral-900"}`;

  return (
    <div className={`min-h-screen ${isDark ? "bg-zinc-950" : "bg-neutral-50"}`}>
      <div className="max-w-[1500px] mx-auto px-4 py-8">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between mb-8">
          <div>
            <h1 className={`text-3xl font-bold tracking-tight ${heading}`}>Routine Analytics</h1>
            <p className={`text-sm mt-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Discipline patterns, consistency trends, and failure analysis.</p>
          </div>

          {/* Period filter */}
          <div className={`flex gap-1 rounded-xl border p-1 self-start lg:self-auto ${isDark ? "border-zinc-800 bg-zinc-900" : "border-neutral-200 bg-white"}`}>
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  period === p.value
                    ? isDark ? "bg-zinc-700 text-white" : "bg-neutral-900 text-white"
                    : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

{/* ── Empty state ─────────────────────────────────────────────────── */}
        {isLoaded && !hasData && (
          <div className={`${card} text-center py-20`}>
            <p className={`text-base ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              No routine data available yet.
            </p>
            <p className={`text-sm mt-1 ${muted}`}>
              Start tracking routines to unlock analytics.
            </p>
          </div>
        )}

        {(!isLoaded || hasData) && (
          <>
            {/* ── Section 1: Executive Summary ───────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
              <KpiCard
                isDark={isDark}
                label="Health Score"
                value={metrics ? `${metrics.healthScore}` : "—"}
                loading={!isLoaded}
                sub={metrics && <DeltaBadge delta={metrics.healthScore - metrics.prevHealthScore} />}
              />
              <KpiCard
                isDark={isDark}
                label="Completion Rate"
                value={metrics ? `${metrics.completionRate}%` : "—"}
                loading={!isLoaded}
                sub={metrics && <DeltaBadge delta={metrics.completionRate - metrics.prevCompletionRate} suffix="%" />}
              />
              <KpiCard
                isDark={isDark}
                label="Current Streak"
                value={metrics ? `${metrics.currentStreak}d` : "—"}
                loading={!isLoaded}
              />
              <KpiCard
                isDark={isDark}
                label="Longest Streak"
                value={metrics ? `${metrics.longestStreak}d` : "—"}
                loading={!isLoaded}
              />
              <KpiCard
                isDark={isDark}
                label="Active Routines"
                value={metrics ? `${metrics.activeRoutines}` : "—"}
                loading={!isLoaded}
              />
              <KpiCard
                isDark={isDark}
                label="Days Tracked"
                value={metrics ? `${metrics.daysTracked}` : "—"}
                loading={!isLoaded}
              />
            </div>

            {/* ── Section 2: Key Insights ─────────────────────────────────── */}
            <div className={`${card} mb-8`}>
              <h2 className={sectionHead}>Key Insights</h2>
              {!isLoaded ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
                </div>
              ) : insights ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                  {/* Strongest */}
                  <div className={`rounded-xl border p-4 ${isDark ? "border-zinc-800 bg-zinc-800/40" : "border-neutral-100 bg-neutral-50"}`}>
                    <p className={`text-xs font-medium mb-2 ${label}`}>Strongest Routine</p>
                    {insights.strongestRoutine ? (
                      <>
                        <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.strongestRoutine.name}</p>
                        <p className={`text-xs mt-1 text-emerald-400 font-medium`}>Score {insights.strongestRoutine.healthScore}</p>
                        <p className={`text-xs ${muted}`}>{insights.strongestRoutine.currentStreak}d streak</p>
                      </>
                    ) : <p className={`text-xs ${muted}`}>Not enough data</p>}
                  </div>

                  {/* Weakest */}
                  <div className={`rounded-xl border p-4 ${isDark ? "border-zinc-800 bg-zinc-800/40" : "border-neutral-100 bg-neutral-50"}`}>
                    <p className={`text-xs font-medium mb-2 ${label}`}>Weakest Routine</p>
                    {insights.weakestRoutine ? (
                      <>
                        <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.weakestRoutine.name}</p>
                        <p className={`text-xs mt-1 text-red-400 font-medium`}>Score {insights.weakestRoutine.healthScore}</p>
                        <p className={`text-xs ${muted}`}>{insights.weakestRoutine.missedCount} misses</p>
                      </>
                    ) : <p className={`text-xs ${muted}`}>Not enough data</p>}
                  </div>

                  {/* Most Improved */}
                  <div className={`rounded-xl border p-4 ${isDark ? "border-zinc-800 bg-zinc-800/40" : "border-neutral-100 bg-neutral-50"}`}>
                    <p className={`text-xs font-medium mb-2 ${label}`}>Most Improved</p>
                    {insights.mostImproved ? (
                      <>
                        <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.mostImproved.name}</p>
                        <p className={`text-xs mt-1 text-emerald-400 font-medium`}>+{insights.mostImproved.improvement}pts</p>
                        <p className={`text-xs ${muted}`}>vs previous period</p>
                      </>
                    ) : <p className={`text-xs ${muted}`}>Not enough data</p>}
                  </div>

                  {/* Biggest Bottleneck */}
                  <div className={`rounded-xl border p-4 ${isDark ? "border-zinc-800 bg-zinc-800/40" : "border-neutral-100 bg-neutral-50"}`}>
                    <p className={`text-xs font-medium mb-2 ${label}`}>Biggest Bottleneck</p>
                    {insights.biggestBottleneck ? (
                      <>
                        <p className={`text-sm font-semibold truncate ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.biggestBottleneck.reason}</p>
                        <p className={`text-xs mt-1 text-red-400 font-medium`}>{insights.biggestBottleneck.percent}% of misses</p>
                      </>
                    ) : <p className={`text-xs ${muted}`}>No missed reasons recorded</p>}
                  </div>

                  {/* Trend */}
                  <div className={`rounded-xl border p-4 ${isDark ? "border-zinc-800 bg-zinc-800/40" : "border-neutral-100 bg-neutral-50"}`}>
                    <p className={`text-xs font-medium mb-2 ${label}`}>Trend</p>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className={`text-xs ${muted}`}>Current</span>
                        <span className={`text-xs font-medium ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.trend.current}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`text-xs ${muted}`}>Previous</span>
                        <span className={`text-xs font-medium ${isDark ? "text-white" : "text-neutral-900"}`}>{insights.trend.previous}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={`text-xs ${muted}`}>Change</span>
                        <DeltaBadge delta={insights.trend.diff} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* ── Section 3: Routine Performance ─────────────────────────── */}
            <div className={`${card} mb-8`}>
              <h2 className={sectionHead}>Routine Performance</h2>
              <PerformanceTable rows={perfRows} isDark={isDark} loading={!isLoaded} />
            </div>

            {/* ── Section 4: Failure Analysis ─────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <div className={card}>
                <h2 className={sectionHead}>Top Missed Reasons</h2>
                {!isLoaded ? (
                  <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
                ) : failAnalysis && failAnalysis.topMissedReasons.length > 0 ? (
                  <div className="space-y-3">
                    {failAnalysis.topMissedReasons.map((r) => (
                      <ReasonBar key={r.reason} reason={r.reason} count={r.count} percent={r.percent} isDark={isDark} />
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${muted}`}>No missed entries recorded in this period.</p>
                )}
              </div>

              <div className={card}>
                <h2 className={sectionHead}>Top Partial Reasons</h2>
                {!isLoaded ? (
                  <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
                ) : failAnalysis && failAnalysis.topPartialReasons.length > 0 ? (
                  <div className="space-y-3">
                    {failAnalysis.topPartialReasons.map((r) => (
                      <ReasonBar
                        key={r.reason}
                        reason={r.reason}
                        count={r.count}
                        percent={r.percent}
                        isDark={isDark}
                      />
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${muted}`}>No partial entries recorded in this period.</p>
                )}
              </div>
            </div>

            {/* ── Section 5: Routine Failure Breakdown ────────────────────── */}
            {failBreakdown.length > 0 && (
              <div className={`${card} mb-8`}>
                <h2 className={sectionHead}>Routine Failure Breakdown</h2>
                <div className="space-y-2">
                  {failBreakdown.map((b) => (
                    <FailureCard
                      key={b.routineId}
                      routineName={b.routineName}
                      totalMisses={b.totalMisses}
                      reasons={b.reasons}
                      isDark={isDark}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ── Section 6: Consistency Trends ───────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Weekly Completion Rate */}
              <div className={card}>
                <h2 className={sectionHead}>Weekly Completion Rate</h2>
                {!isLoaded ? (
                  <Skeleton className="h-52" />
                ) : trendData.length === 0 ? (
                  <p className={`text-sm ${muted}`}>No data for this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={trendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={grid} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={{ stroke: stroke }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                      <Tooltip
                        contentStyle={{ background: isDark ? "#18181b" : "#fff", border: `1px solid ${isDark ? "#3f3f46" : "#e5e7eb"}`, borderRadius: 8, fontSize: 12 }}
                        formatter={(v) => [`${v}%`, "Completion"]}
                      />
                      <Line type="monotone" dataKey="completionRate" stroke="#6366f1" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Health Score Trend */}
              <div className={card}>
                <h2 className={sectionHead}>Health Score Trend</h2>
                {!isLoaded ? (
                  <Skeleton className="h-52" />
                ) : trendData.length === 0 ? (
                  <p className={`text-sm ${muted}`}>No data for this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={trendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={grid} />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={{ stroke: stroke }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: isDark ? "#18181b" : "#fff", border: `1px solid ${isDark ? "#3f3f46" : "#e5e7eb"}`, borderRadius: 8, fontSize: 12 }}
                        formatter={(v) => [v, "Health Score"]}
                      />
                      <Bar dataKey="healthScore" fill="#6366f1" radius={[3, 3, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
