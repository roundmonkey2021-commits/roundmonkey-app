import { Routine } from "../app/hooks/useRoutines";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AnalyticsPeriod = "7d" | "30d" | "90d" | "ytd" | "all";

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;
}

export interface HealthScoreResult {
  score: number;
  doneCount: number;
  partialCount: number;
  missedCount: number;
  totalRecorded: number;
}

export interface RoutinePerformance {
  routineId: string;
  routineName: string;
  healthScore: number;
  donePercent: number;
  partialPercent: number;
  missedPercent: number;
  currentStreak: number;
  longestStreak: number;
  totalRecorded: number;
}

export interface OverallMetrics {
  healthScore: number;
  prevHealthScore: number;
  completionRate: number;
  prevCompletionRate: number;
  currentStreak: number;
  longestStreak: number;
  activeRoutines: number;
  daysTracked: number;
}

export interface FailureReason {
  reason: string;
  count: number;
  percent: number;
}

export interface FailureAnalysis {
  topMissedReasons: FailureReason[];
  topPartialReasons: FailureReason[];
}

export interface RoutineFailureBreakdown {
  routineId: string;
  routineName: string;
  totalMisses: number;
  reasons: Array<{ reason: string; count: number }>;
}

export interface InsightResult {
  strongestRoutine: { name: string; healthScore: number; currentStreak: number } | null;
  weakestRoutine: { name: string; healthScore: number; missedCount: number } | null;
  mostImproved: { name: string; improvement: number } | null;
  biggestBottleneck: { reason: string; percent: number } | null;
  trend: { current: number; previous: number; diff: number };
}

export interface WeeklyDataPoint {
  week: string;
  completionRate: number;
  healthScore: number;
}

// ─── Date helpers ─────────────────────────────────────────────────────────────

function localDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayKey(): string {
  return localDateStr(new Date());
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00"); // parse as local midnight
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}

function getDatesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const cur = new Date(start + "T00:00:00"); // local midnight
  const endDate = new Date(end + "T00:00:00");
  while (cur <= endDate) {
    dates.push(localDateStr(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function startOfYear(): string {
  return `${new Date().getFullYear()}-01-01`;
}

function earliestDate(routines: Routine[]): string {
  const dates = routines.flatMap((r) => Object.keys(r.completedDates ?? {}));
  if (dates.length === 0) return todayKey();
  return dates.sort()[0];
}

// ─── Diagnostic helper (remove after debugging) ───────────────────────────────

export interface DiagnosticInfo {
  routineCount: number;
  totalCompletionRecords: number;
  filteredRecords: number;
  rangeStart: string;
  rangeEnd: string;
  routinesSample: Array<{
    id: string;
    block: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    completionCount: number;
  }>;
}

export function getDiagnosticInfo(routines: Routine[], range: DateRange): DiagnosticInfo {
  const totalCompletionRecords = routines.reduce(
    (sum, r) => sum + Object.keys(r.completedDates ?? {}).length,
    0,
  );

  const dates = getDatesInRange(range.startDate, range.endDate);
  let filteredRecords = 0;
  for (const r of routines) {
    for (const date of dates) {
      if (isActiveOn(r, date) && getCompletion(r, date)) filteredRecords++;
    }
  }

  console.log("[RoutineAnalytics] Diagnostic:", {
    routineCount: routines.length,
    totalCompletionRecords,
    filteredRecords,
    range,
    routines: routines.map((r) => ({
      block: r.block,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo,
      completionDates: Object.keys(r.completedDates ?? {}),
    })),
  });

  return {
    routineCount: routines.length,
    totalCompletionRecords,
    filteredRecords,
    rangeStart: range.startDate,
    rangeEnd: range.endDate,
    routinesSample: routines.map((r) => ({
      id: r.id,
      block: r.block,
      effectiveFrom: r.effectiveFrom ?? null,
      effectiveTo: r.effectiveTo,
      completionCount: Object.keys(r.completedDates ?? {}).length,
    })),
  };
}

export function getDateRange(period: AnalyticsPeriod, routines: Routine[]): DateRange {
  const end = todayKey();
  switch (period) {
    case "7d":  return { startDate: addDays(end, -6),  endDate: end };
    case "30d": return { startDate: addDays(end, -29), endDate: end };
    case "90d": return { startDate: addDays(end, -89), endDate: end };
    case "ytd": return { startDate: startOfYear(),     endDate: end };
    case "all": return { startDate: earliestDate(routines), endDate: end };
  }
}

export function getPrevDateRange(range: DateRange): DateRange {
  const days = getDatesInRange(range.startDate, range.endDate).length;
  return {
    startDate: addDays(range.startDate, -days),
    endDate:   addDays(range.endDate,   -days),
  };
}

// ─── Core helpers ─────────────────────────────────────────────────────────────

function isActiveOn(r: Routine, date: string): boolean {
  // effectiveFrom may be null in the DB for routines that pre-date the column.
  // Treat null as "active from the beginning of time".
  const fromOk = !r.effectiveFrom || r.effectiveFrom <= date;
  const toOk = r.effectiveTo === null || r.effectiveTo >= date;
  return fromOk && toOk;
}

// Safe accessor — completedDates is optional on the Routine type
function getCompletion(r: Routine, date: string) {
  return r.completedDates?.[date] ?? null;
}

// ─── Health Score ─────────────────────────────────────────────────────────────

export function calculateHealthScore(
  routine: Routine,
  range: DateRange,
): HealthScoreResult {
  const dates = getDatesInRange(range.startDate, range.endDate);
  let done = 0, partial = 0, missed = 0;

  for (const date of dates) {
    if (!isActiveOn(routine, date)) continue;
    const c = getCompletion(routine, date);
    if (!c) continue;
    if (c.status === "done") done++;
    else if (c.status === "partial") partial++;
    else if (c.status === "not-done") missed++;
  }

  const total = done + partial + missed;
  const earned = done * 100 + partial * 50;
  const score = total === 0 ? 0 : Math.round(earned / total);

  return { score, doneCount: done, partialCount: partial, missedCount: missed, totalRecorded: total };
}

// ─── Completion Rate ──────────────────────────────────────────────────────────

export function calculateCompletionRate(routine: Routine, range: DateRange): number {
  const { doneCount, totalRecorded } = calculateHealthScore(routine, range);
  return totalRecorded === 0 ? 0 : Math.round((doneCount / totalRecorded) * 100);
}

// ─── Streaks ──────────────────────────────────────────────────────────────────

export function calculateRoutineStreaks(routine: Routine): { current: number; longest: number } {
  const allDates = Object.keys(routine.completedDates).sort();
  if (allDates.length === 0) return { current: 0, longest: 0 };

  const dateSet = new Set(allDates);
  const earliest = allDates[0];
  const today = todayKey();
  const allDays = getDatesInRange(earliest, today);

  let current = 0;
  let longest = 0;
  let running = 0;

  // Walk forward to find longest
  for (const date of allDays) {
    if (!isActiveOn(routine, date)) continue;
    const s = getCompletion(routine, date)?.status;
    if (s === "done") {
      running++;
      longest = Math.max(longest, running);
    } else if (dateSet.has(date)) {
      // explicit record that isn't done → break
      running = 0;
    }
    // no record → could be an unlogged day; don't break (lenient)
  }

  // Current: walk backwards from today
  for (let i = allDays.length - 1; i >= 0; i--) {
    const date = allDays[i];
    if (!isActiveOn(routine, date)) continue;
    const s = getCompletion(routine, date)?.status;
    if (s === "done") {
      current++;
    } else if (dateSet.has(date)) {
      break;
    } else {
      // unlogged day → break current streak
      break;
    }
  }

  return { current, longest: Math.max(longest, current) };
}

export function calculateOverallCurrentStreak(routines: Routine[]): number {
  const today = todayKey();
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    const date = addDays(today, -i);
    const activeOnDay = routines.filter((r) => isActiveOn(r, date));
    if (activeOnDay.length === 0) continue; // no routines that day — skip

    const allDone = activeOnDay.every(
      (r) => getCompletion(r, date)?.status === "done",
    );
    const anyRecorded = activeOnDay.some((r) => getCompletion(r, date));
    if (allDone && anyRecorded) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

export function calculateOverallLongestStreak(routines: Routine[]): number {
  if (routines.length === 0) return 0;
  const allDates = routines.flatMap((r) => Object.keys(r.completedDates));
  if (allDates.length === 0) return 0;

  const earliest = allDates.sort()[0];
  const today = todayKey();
  const days = getDatesInRange(earliest, today);

  let longest = 0;
  let running = 0;

  for (const date of days) {
    const activeOnDay = routines.filter((r) => isActiveOn(r, date));
    if (activeOnDay.length === 0) continue;

    const allDone = activeOnDay.every((r) => getCompletion(r, date)?.status === "done");
    const anyRecorded = activeOnDay.some((r) => getCompletion(r, date));
    if (allDone && anyRecorded) {
      running++;
      longest = Math.max(longest, running);
    } else if (anyRecorded) {
      running = 0;
    }
  }

  return longest;
}

// ─── Overall Metrics ──────────────────────────────────────────────────────────

export function calculateOverallMetrics(
  routines: Routine[],
  range: DateRange,
): OverallMetrics {
  const prev = getPrevDateRange(range);

  // Aggregate across all routines
  function aggregate(r: DateRange) {
    let done = 0, partial = 0, missed = 0;
    for (const routine of routines) {
      const h = calculateHealthScore(routine, r);
      done += h.doneCount;
      partial += h.partialCount;
      missed += h.missedCount;
    }
    const total = done + partial + missed;
    const health = total === 0 ? 0 : Math.round((done * 100 + partial * 50) / total);
    const completion = total === 0 ? 0 : Math.round((done / total) * 100);
    return { health, completion, total, done };
  }

  const cur = aggregate(range);
  const prv = aggregate(prev);

  const daysTracked = new Set(
    routines.flatMap((r) => Object.keys(r.completedDates)),
  ).size;

  const activeRoutines = routines.filter((r) => r.effectiveTo === null).length;

  return {
    healthScore: cur.health,
    prevHealthScore: prv.health,
    completionRate: cur.completion,
    prevCompletionRate: prv.completion,
    currentStreak: calculateOverallCurrentStreak(routines),
    longestStreak: calculateOverallLongestStreak(routines),
    activeRoutines,
    daysTracked,
  };
}

// ─── Routine Performance table ────────────────────────────────────────────────

export function calculateRoutinePerformance(
  routines: Routine[],
  range: DateRange,
): RoutinePerformance[] {
  return routines.map((r) => {
    const h = calculateHealthScore(r, range);
    const { current, longest } = calculateRoutineStreaks(r);
    const total = h.totalRecorded;
    return {
      routineId: r.id,
      routineName: r.block,
      healthScore: h.score,
      donePercent: total === 0 ? 0 : Math.round((h.doneCount / total) * 100),
      partialPercent: total === 0 ? 0 : Math.round((h.partialCount / total) * 100),
      missedPercent: total === 0 ? 0 : Math.round((h.missedCount / total) * 100),
      currentStreak: current,
      longestStreak: longest,
      totalRecorded: total,
    };
  });
}

// ─── Failure Analysis ─────────────────────────────────────────────────────────

function groupReasons(
  routines: Routine[],
  range: DateRange,
  targetStatus: "not-done" | "partial",
): FailureReason[] {
  const counts: Record<string, number> = {};
  let total = 0;

  for (const routine of routines) {
    const dates = getDatesInRange(range.startDate, range.endDate);
    for (const date of dates) {
      if (!isActiveOn(routine, date)) continue;
      const c = getCompletion(routine, date);
      if (!c || c.status !== targetStatus) continue;
      const key = (c.reason?.trim() || "No reason given");
      counts[key] = (counts[key] ?? 0) + 1;
      total++;
    }
  }

  if (total === 0) return [];

  return Object.entries(counts)
    .map(([reason, count]) => ({
      reason,
      count,
      percent: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export function calculateFailureAnalysis(
  routines: Routine[],
  range: DateRange,
): FailureAnalysis {
  return {
    topMissedReasons: groupReasons(routines, range, "not-done"),
    topPartialReasons: groupReasons(routines, range, "partial"),
  };
}

// ─── Routine Failure Breakdown ────────────────────────────────────────────────

export function calculateRoutineFailureBreakdown(
  routines: Routine[],
  range: DateRange,
): RoutineFailureBreakdown[] {
  return routines
    .map((r) => {
      const reasonCounts: Record<string, number> = {};
      let totalMisses = 0;

      const dates = getDatesInRange(range.startDate, range.endDate);
      for (const date of dates) {
        if (!isActiveOn(r, date)) continue;
        const c = getCompletion(r, date);
        if (!c || c.status !== "not-done") continue;
        totalMisses++;
        const key = c.reason?.trim() || "No reason given";
        reasonCounts[key] = (reasonCounts[key] ?? 0) + 1;
      }

      return {
        routineId: r.id,
        routineName: r.block,
        totalMisses,
        reasons: Object.entries(reasonCounts)
          .map(([reason, count]) => ({ reason, count }))
          .sort((a, b) => b.count - a.count),
      };
    })
    .filter((b) => b.totalMisses > 0)
    .sort((a, b) => b.totalMisses - a.totalMisses);
}

// ─── Insights ─────────────────────────────────────────────────────────────────

export function calculateInsights(
  routines: Routine[],
  range: DateRange,
): InsightResult {
  const prev = getPrevDateRange(range);
  const perfs = calculateRoutinePerformance(routines, range);
  const prevPerfs = calculateRoutinePerformance(routines, prev);

  const withData = perfs.filter((p) => p.totalRecorded > 0);

  const strongest = withData.length === 0 ? null :
    withData.reduce((best, p) => p.healthScore > best.healthScore ? p : best, withData[0]);

  const weakest = withData.length === 0 ? null :
    withData.reduce((worst, p) => p.healthScore < worst.healthScore ? p : worst, withData[0]);

  // Most improved: biggest positive delta in health score
  let mostImproved: { name: string; improvement: number } | null = null;
  for (const p of perfs) {
    const prev = prevPerfs.find((pp) => pp.routineId === p.routineId);
    if (!prev || prev.totalRecorded === 0 || p.totalRecorded === 0) continue;
    const delta = p.healthScore - prev.healthScore;
    if (delta > 0 && (mostImproved === null || delta > mostImproved.improvement)) {
      mostImproved = { name: p.routineName, improvement: delta };
    }
  }

  // Biggest bottleneck (most common not-done reason)
  const missed = calculateFailureAnalysis(routines, range).topMissedReasons;
  const biggestBottleneck = missed.length === 0 ? null :
    { reason: missed[0].reason, percent: missed[0].percent };

  // Trend
  const curHealth = perfs.length === 0 ? 0 :
    Math.round(perfs.reduce((s, p) => s + p.healthScore * p.totalRecorded, 0) /
      Math.max(1, perfs.reduce((s, p) => s + p.totalRecorded, 0)));
  const prvHealth = prevPerfs.length === 0 ? 0 :
    Math.round(prevPerfs.reduce((s, p) => s + p.healthScore * p.totalRecorded, 0) /
      Math.max(1, prevPerfs.reduce((s, p) => s + p.totalRecorded, 0)));

  return {
    strongestRoutine: strongest
      ? { name: strongest.routineName, healthScore: strongest.healthScore, currentStreak: strongest.currentStreak }
      : null,
    weakestRoutine: weakest
      ? { name: weakest.routineName, healthScore: weakest.healthScore, missedCount: calculateHealthScore(routines.find(r => r.id === weakest.routineId)!, range).missedCount }
      : null,
    mostImproved,
    biggestBottleneck,
    trend: { current: curHealth, previous: prvHealth, diff: curHealth - prvHealth },
  };
}

// ─── Trend Data (weekly) ──────────────────────────────────────────────────────

function formatWeekLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const month = d.toLocaleString("en-US", { month: "short" });
  const weekOfMonth = Math.ceil(d.getDate() / 7);
  return `${month} W${weekOfMonth}`;
}

export function calculateTrendData(
  routines: Routine[],
  range: DateRange,
): WeeklyDataPoint[] {
  const dates = getDatesInRange(range.startDate, range.endDate);
  if (dates.length === 0) return [];

  // Group into weeks
  const weeks: Record<string, string[]> = {};
  for (const date of dates) {
    const weekStart = getWeekStart(date);
    if (!weeks[weekStart]) weeks[weekStart] = [];
    weeks[weekStart].push(date);
  }

  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, weekDates]) => {
      let done = 0, partial = 0, missed = 0;
      for (const date of weekDates) {
        for (const r of routines) {
          if (!isActiveOn(r, date)) continue;
          const c = getCompletion(r, date);
          if (!c) continue;
          if (c.status === "done") done++;
          else if (c.status === "partial") partial++;
          else if (c.status === "not-done") missed++;
        }
      }
      const total = done + partial + missed;
      const completionRate = total === 0 ? 0 : Math.round((done / total) * 100);
      const healthScore = total === 0 ? 0 : Math.round((done * 100 + partial * 50) / total);
      return {
        week: formatWeekLabel(weekStart),
        completionRate,
        healthScore,
      };
    });
}

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - day);
  return d.toISOString().split("T")[0];
}
