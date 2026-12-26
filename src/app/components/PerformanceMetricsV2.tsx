import { useState, useMemo, useEffect } from "react";
import { Download } from "lucide-react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from "recharts";
import { useTheme } from "../hooks/useTheme";
import { useTrades } from "../hooks/useTrades";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { calculatePnL } from "../utils/tradeCalculations";
import {
  getUniquePhases,
  filterTradesByPhases,
  parsePhaseLabel,
} from "../utils/phaseUtils";
import { PhaseFilter } from "./performance-metrics/PhaseFilter";
import { PnLPerTradeChart } from "./performance-metrics/overview/PnLPerTradeChart";
import { AvgPointsPerLotChart } from "./performance-metrics/overview/AvgPointsPerLotChart";
import { PnLDistributionChart } from "./performance-metrics/overview/PnLDistributionChart";
import { ExpectancyTrendChart } from "./performance-metrics/overview/ExpectancyTrendChart";
import { WinRateTrendChart } from "./performance-metrics/overview/WinRateTrendChart";
import { OverallGrossProfitLossChart } from "./performance-metrics/overview/OverallGrossProfitLossChart";
import { GrossProfitLossDistributionChart } from "./performance-metrics/overview/GrossProfitLossDistributionChart";
import { AvgWinnersVsLosersChart } from "./performance-metrics/overview/AvgWinnersVsLosersChart";
import { AvgWinnersVsLosersDistributionChart } from "./performance-metrics/overview/AvgWinnersVsLosersDistributionChart";
import { WeekdayAnalytics } from "./performance-metrics/overview/WeekdayAnalytics";
import { DTEAnalytics } from "./performance-metrics/overview/DTEAnalytics";
import { HoldDurationAnalytics } from "./performance-metrics/overview/HoldDurationAnalytics";
import { TimeSlotAnalytics } from "./performance-metrics/overview/TimeSlotAnalytics";
import { MoneynessAnalytics } from "./performance-metrics/overview/MoneynessAnalytics";
import { ReEntryAnalytics } from "./performance-metrics/overview/ReEntryAnalytics";

const getTradeSortTimestamp = (trade: any): number => {
  const exitDateStr = trade.exitDate || trade.exit_date;
  const exitTimeStr = trade.exitTime || trade.exit_time;
  if (exitDateStr && exitTimeStr) {
    const dt = new Date(
      `${exitDateStr}T${exitTimeStr.length === 5 ? `${exitTimeStr}:00` : exitTimeStr}`,
    );
    if (!isNaN(dt.getTime())) return dt.getTime();
  }
  if (trade.timestamp) {
    const ts = new Date(trade.timestamp).getTime();
    if (!isNaN(ts)) return ts;
  }
  const entryDateStr = trade.entryDate || trade.entry_date;
  const entryTimeStr = trade.entryTime || trade.entry_time;
  if (entryDateStr && entryTimeStr) {
    const dt = new Date(
      `${entryDateStr}T${entryTimeStr.length === 5 ? `${entryTimeStr}:00` : entryTimeStr}`,
    );
    if (!isNaN(dt.getTime())) return dt.getTime();
  }
  const fallback = exitDateStr
    ? new Date(exitDateStr).getTime()
    : new Date(entryDateStr).getTime();
  return isNaN(fallback) ? 0 : fallback;
};

const formatIndianCurrency = (num: number): string => {
  const rounded = Math.round(Math.abs(num));
  const intPart = rounded.toString();
  if (intPart.length <= 3) return intPart;
  const lastThree = intPart.slice(-3);
  const remaining = intPart.slice(0, -3);
  return remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
};

const formatAxisCurrency = (num: number): string => {
  if (num === 0) return "0";
  const absNum = Math.abs(num);
  if (absNum >= 100000) {
    return `${num < 0 ? "-" : ""}${(absNum / 100000).toFixed(1)}L`;
  }
  if (absNum >= 1000) {
    return `${num < 0 ? "-" : ""}${(absNum / 1000).toFixed(0)}K`;
  }
  return num.toString();
};

export function PerformanceMetricsV2() {
  const { theme } = useTheme();
  const { user, loading, isReady } = useAuth();
  const { trades, loadTrades } = useTrades();
  const isDark = theme === "dark";

  useEffect(() => {
    if (!loading && user && isReady) {
      loadTrades();
    }
  }, [user, loading, isReady]);

  // Toolbar Filter & Frame State
  const [equityPnlTimeFrame, setEquityPnlTimeFrame] = useState<
    "trades" | "daily" | "weekly" | "monthly"
  >("trades");
  const [dateRangeFilter, setDateRangeFilter] = useState<
    "all" | "7d" | "30d" | "90d" | "ytd"
  >("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "wins" | "losses">(
    "all",
  );
  const [sharedHoverIndex, setSharedHoverIndex] = useState<number | null>(null);
  const [contextAnalyticsTab, setContextAnalyticsTab] = useState<
    "weekday" | "dte" | "moneyness" | "timeslots" | "holdduration" | "reentry"
  >("weekday");

  // Phase filtering
  const availablePhases = useMemo(() => getUniquePhases(trades), [trades]);
  const [selectedPhases, setSelectedPhases] = useState<string[]>([]);

  useEffect(() => {
    if (availablePhases.length > 0 && selectedPhases.length === 0) {
      setSelectedPhases(availablePhases);
    }
  }, [availablePhases]);

  // Filter closed trades by Phase, Date Range, and Outcome Status
  const closedTrades = useMemo(() => {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    let base = trades.filter((t) => calculatePnL(t) !== undefined);

    if (
      selectedPhases.length > 0 &&
      selectedPhases.length < availablePhases.length
    ) {
      base = filterTradesByPhases(base, selectedPhases);
    }

    if (dateRangeFilter !== "all") {
      base = base.filter((t) => {
        const ts = getTradeSortTimestamp(t);
        if (!ts) return false;
        const d = new Date(ts);
        if (dateRangeFilter === "ytd") return d >= startOfYear;
        const days =
          dateRangeFilter === "7d" ? 7 : dateRangeFilter === "30d" ? 30 : 90;
        const cutoff = new Date(now);
        cutoff.setDate(now.getDate() - days);
        return d >= cutoff;
      });
    }

    if (statusFilter !== "all") {
      base = base.filter((t) => {
        const net = (calculatePnL(t) || 0) - (t.charges ?? 0);
        return statusFilter === "wins" ? net > 0 : net < 0;
      });
    }

    return base;
  }, [
    trades,
    selectedPhases,
    availablePhases,
    dateRangeFilter,
    statusFilter,
  ]);

  // Unified Equity Curve & Top-Hanging Underwater Drawdown Series (Net of Charges)
  const unifiedEquityData = useMemo(() => {
    const sorted = [...closedTrades]
      .filter(
        (t) =>
          t.exitDate && t.exitPremium !== undefined && t.exitPremium !== null,
      )
      .sort((a, b) => getTradeSortTimestamp(a) - getTradeSortTimestamp(b));

    if (sorted.length === 0) return [];

    if (equityPnlTimeFrame === "trades") {
      let cum = 0;
      let peak = 0;
      return sorted.map((trade, index) => {
        const net = (calculatePnL(trade) || 0) - (trade.charges ?? 0);
        cum += net;
        if (cum > peak) peak = cum;
        const drawdown = cum - peak; // <= 0
        return {
          label: `T${index + 1}`,
          fullLabel: `Trade #${index + 1} (${trade.exitDate})`,
          equity: cum,
          equityPos: cum >= 0 ? cum : 0,
          equityNeg: cum < 0 ? cum : 0,
          equityLinePos: cum >= 0 ? cum : null,
          equityLineNeg: cum <= 0 ? cum : null,
          drawdown,
          periodPnL: net,
          tradesCount: 1,
          phase: trade.phase || "Unknown",
        };
      });
    }

    const buckets = new Map<
      string,
      { pnl: number; count: number; phases: Set<string> }
    >();

    sorted.forEach((trade) => {
      if (!trade.exitDate) return;
      const d = new Date(trade.exitDate);
      if (isNaN(d.getTime())) return;

      let key = "";
      if (equityPnlTimeFrame === "daily") {
        key = d.toISOString().split("T")[0];
      } else if (equityPnlTimeFrame === "weekly") {
        const ws = new Date(d);
        ws.setDate(d.getDate() - d.getDay());
        key = ws.toISOString().split("T")[0];
      } else {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }

      if (!buckets.has(key)) {
        buckets.set(key, { pnl: 0, count: 0, phases: new Set() });
      }
      const entry = buckets.get(key)!;
      entry.pnl += (calculatePnL(trade) || 0) - (trade.charges ?? 0);
      entry.count += 1;
      if (trade.phase) entry.phases.add(trade.phase);
    });

    const ordered = Array.from(buckets.entries()).sort((a, b) =>
      a[0].localeCompare(b[0]),
    );

    let cum = 0;
    let peak = 0;
    return ordered.map(([key, data]) => {
      cum += data.pnl;
      if (cum > peak) peak = cum;
      const drawdown = cum - peak;

      let label = key;
      if (equityPnlTimeFrame === "daily" || equityPnlTimeFrame === "weekly") {
        label = new Date(key).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
        });
      } else {
        const [y, m] = key.split("-");
        label = new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString(
          "en-IN",
          { month: "short", year: "2-digit" },
        );
      }

      const phase =
        data.phases.size > 0
          ? Array.from(data.phases)[data.phases.size - 1]
          : "Unknown";

      return {
        label,
        fullLabel: `${label} (${data.count} ${data.count === 1 ? "trade" : "trades"})`,
        equity: cum,
        equityPos: cum >= 0 ? cum : 0,
        equityNeg: cum < 0 ? cum : 0,
        equityLinePos: cum >= 0 ? cum : null,
        equityLineNeg: cum <= 0 ? cum : null,
        drawdown,
        periodPnL: data.pnl,
        tradesCount: data.count,
        phase,
      };
    });
  }, [closedTrades, equityPnlTimeFrame]);

  // Dual Y-Axis Domains so Drawdown hangs from top (0 -> -maxDD*2.8) and Equity sits cleanly below
  const { equityDomain, drawdownDomain } = useMemo(() => {
    if (unifiedEquityData.length === 0) {
      return {
        equityDomain: [0, 10000] as [number, number],
        drawdownDomain: [-10000, 0] as [number, number],
      };
    }
    const equities = unifiedEquityData.map((d) => d.equity);
    const minEq = Math.min(0, ...equities);
    const maxEq = Math.max(0, ...equities);
    const eqSpan = Math.max(1000, maxEq - minEq);
    const eqTop = maxEq + eqSpan * 0.42;
    const eqBottom = minEq - eqSpan * 0.08;

    const minDD = Math.min(0, ...unifiedEquityData.map((d) => d.drawdown));
    const maxAbsDD = Math.max(1000, Math.abs(minDD));
    const ddBottom = -(maxAbsDD * 2.8);

    return {
      equityDomain: [Math.floor(eqBottom), Math.ceil(eqTop)] as [number, number],
      drawdownDomain: [Math.floor(ddBottom), 0] as [number, number],
    };
  }, [unifiedEquityData]);

  // Phase segments for subtle background bands & boundary markers
  const { phaseSegments, phaseBoundaries } = useMemo(() => {
    const segments: {
      phase: string;
      startIndex: number;
      endIndex: number;
      label: string;
    }[] = [];
    const boundaries: number[] = [];

    if (unifiedEquityData.length === 0) {
      return { phaseSegments: segments, phaseBoundaries: boundaries };
    }

    let currentPhase = unifiedEquityData[0].phase;
    let segmentStart = 0;

    for (let i = 1; i < unifiedEquityData.length; i++) {
      if (unifiedEquityData[i].phase !== currentPhase) {
        segments.push({
          phase: currentPhase,
          startIndex: segmentStart,
          endIndex: i - 1,
          label: parsePhaseLabel(currentPhase),
        });
        boundaries.push(i);
        currentPhase = unifiedEquityData[i].phase;
        segmentStart = i;
      }
    }

    segments.push({
      phase: currentPhase,
      startIndex: segmentStart,
      endIndex: unifiedEquityData.length - 1,
      label: parsePhaseLabel(currentPhase),
    });

    return { phaseSegments: segments, phaseBoundaries: boundaries };
  }, [unifiedEquityData]);

  const worstDrawdownIndex = useMemo(() => {
    if (unifiedEquityData.length === 0) return -1;
    return unifiedEquityData.reduce(
      (minIdx, curr, idx, arr) =>
        curr.drawdown < arr[minIdx].drawdown ? idx : minIdx,
      0,
    );
  }, [unifiedEquityData]);

  const equityXAxisInterval = useMemo(() => {
    const len = unifiedEquityData.length;
    if (len <= 0) return 0;
    if (equityPnlTimeFrame === "trades") {
      if (len <= 30) return 2;
      if (len <= 60) return 5;
      if (len <= 120) return 10;
      return 15;
    }
    if (equityPnlTimeFrame === "daily") {
      if (len <= 15) return 1;
      if (len <= 30) return 3;
      if (len <= 60) return 5;
      return 7;
    }
    return len <= 12 ? 0 : 1;
  }, [unifiedEquityData.length, equityPnlTimeFrame]);

  // Core KPI Calculations (reacts dynamically to Phase / Date / Status filters)
  const kpis = useMemo(() => {
    const winningTrades = closedTrades.filter(
      (t) => (calculatePnL(t) || 0) - (t.charges ?? 0) > 0,
    );
    const losingTrades = closedTrades.filter(
      (t) => (calculatePnL(t) || 0) - (t.charges ?? 0) < 0,
    );

    const grossPnL = closedTrades.reduce(
      (sum, t) => sum + (calculatePnL(t) || 0),
      0,
    );
    const totalCharges = closedTrades.reduce(
      (sum, t) => sum + (t.charges ?? 0),
      0,
    );
    const netPnL = grossPnL - totalCharges;

    const totalProfit = winningTrades.reduce(
      (sum, t) => sum + ((calculatePnL(t) || 0) - (t.charges ?? 0)),
      0,
    );
    const totalLoss = losingTrades.reduce(
      (sum, t) => sum + ((calculatePnL(t) || 0) - (t.charges ?? 0)),
      0,
    );

    const winRate =
      closedTrades.length > 0
        ? (winningTrades.length / closedTrades.length) * 100
        : 0;
    const profitFactor =
      Math.abs(totalLoss) > 0
        ? totalProfit / Math.abs(totalLoss)
        : totalProfit > 0
          ? Infinity
          : 0;
    const expectancy =
      closedTrades.length > 0 ? netPnL / closedTrades.length : 0;

    // Equity & Drawdown curve metrics
    const sorted = [...closedTrades].sort(
      (a, b) => getTradeSortTimestamp(a) - getTradeSortTimestamp(b),
    );
    let cum = 0;
    let peak = 0;
    let maxDD = 0;
    sorted.forEach((t) => {
      const pnl = (calculatePnL(t) || 0) - (t.charges ?? 0);
      cum += pnl;
      if (cum > peak) peak = cum;
      const dd = peak - cum;
      if (dd > maxDD) maxDD = dd;
    });
    const currentDD = Math.max(0, peak - cum);

    // Best / Worst based on selected Frame
    let best = 0;
    let worst = 0;
    if (closedTrades.length > 0) {
      if (equityPnlTimeFrame === "trades") {
        const vals = closedTrades.map(
          (t) => (calculatePnL(t) || 0) - (t.charges ?? 0),
        );
        best = Math.max(...vals);
        worst = Math.min(...vals);
      } else {
        const buckets: Record<string, number> = {};
        closedTrades.forEach((t) => {
          if (!t.exitDate) return;
          const d = new Date(t.exitDate);
          if (isNaN(d.getTime())) return;
          let key = "";
          if (equityPnlTimeFrame === "daily") {
            key = d.toISOString().split("T")[0];
          } else if (equityPnlTimeFrame === "weekly") {
            const ws = new Date(d);
            ws.setDate(d.getDate() - d.getDay());
            key = ws.toISOString().split("T")[0];
          } else {
            key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          }
          buckets[key] =
            (buckets[key] || 0) + ((calculatePnL(t) || 0) - (t.charges ?? 0));
        });
        const bucketVals = Object.values(buckets);
        if (bucketVals.length > 0) {
          best = Math.max(...bucketVals);
          worst = Math.min(...bucketVals);
        }
      }
    }

    return {
      grossPnL,
      totalCharges,
      netPnL,
      winRate,
      winCount: winningTrades.length,
      lossCount: losingTrades.length,
      profitFactor,
      expectancy,
      peakEquity: peak,
      currentEquity: cum,
      currentDD,
      maxDD,
      best,
      worst,
    };
  }, [closedTrades, equityPnlTimeFrame]);

  const bestWorstTitle =
    equityPnlTimeFrame === "trades"
      ? "Best / Worst Trade"
      : equityPnlTimeFrame === "daily"
        ? "Best / Worst Day"
        : equityPnlTimeFrame === "weekly"
          ? "Best / Worst Week"
          : "Best / Worst Month";

  // Export filtered closed trades summary CSV
  const handleExportCSV = () => {
    const headers = [
      "Date",
      "Symbol",
      "Strike",
      "Type",
      "Action",
      "Lots",
      "Entry",
      "Exit",
      "GrossPnL",
      "Charges",
      "NetPnL",
      "Setup",
    ];
    const rows = closedTrades.map((t) => {
      const gross = calculatePnL(t) || 0;
      const charges = t.charges ?? 0;
      return [
        t.exitDate || t.timestamp?.split("T")[0] || "",
        t.symbol,
        t.strikePrice,
        t.optionType,
        t.action,
        t.lotSize || 1,
        t.entryPremium,
        t.exitPremium ?? "",
        gross.toFixed(2),
        charges.toFixed(2),
        (gross - charges).toFixed(2),
        t.setup || "",
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `performance-metrics-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const cardSurface = `rounded-2xl border shadow-sm ${
    isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"
  }`;

  const selectClass = `h-9 px-3 text-xs font-medium rounded-xl border outline-none cursor-pointer transition-colors ${
    isDark
      ? "bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-700"
      : "bg-white border-neutral-200 text-neutral-700 hover:border-neutral-300"
  }`;
  return (
    <div
      className={`min-h-screen ${
        isDark ? "bg-[#0A0A0A] text-zinc-100" : "bg-zinc-50 text-neutral-900"
      }`}
    >
      <div className="max-w-[1500px] mx-auto px-4 py-6 space-y-6">
        {/* Top Header + Compact Toolbar */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className={`text-2xl font-bold tracking-tight ${
                  isDark ? "text-zinc-100" : "text-neutral-900"
                }`}
              >
                Performance Metrics
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                  isDark
                    ? "bg-zinc-900 border-zinc-800 text-zinc-300"
                    : "bg-white border-neutral-200 text-neutral-600"
                }`}
              >
                Net of charges
              </span>
            </div>
            <p
              className={`text-xs mt-1 ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              Comprehensive analytics of your trading performance (all figures
              after brokerage &amp; taxes)
            </p>
          </div>

          {/* Right Toolbar: Frame · Date · Status · Phase · Export */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={equityPnlTimeFrame}
              onChange={(e) =>
                setEquityPnlTimeFrame(
                  e.target.value as "trades" | "daily" | "weekly" | "monthly",
                )
              }
              aria-label="Time Frame"
              className={selectClass}
            >
              <option value="trades">Frame: Trade</option>
              <option value="daily">Frame: Daily</option>
              <option value="weekly">Frame: Weekly</option>
              <option value="monthly">Frame: Monthly</option>
            </select>

            <select
              value={dateRangeFilter}
              onChange={(e) =>
                setDateRangeFilter(
                  e.target.value as "all" | "7d" | "30d" | "90d" | "ytd",
                )
              }
              aria-label="Date Range"
              className={selectClass}
            >
              <option value="all">Date: All</option>
              <option value="7d">Date: Last 7D</option>
              <option value="30d">Date: Last 30D</option>
              <option value="90d">Date: Last 90D</option>
              <option value="ytd">Date: YTD</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "wins" | "losses")
              }
              aria-label="Trade Outcome"
              className={selectClass}
            >
              <option value="all">Status: All</option>
              <option value="wins">Status: Wins</option>
              <option value="losses">Status: Losses</option>
            </select>

            {availablePhases.length > 0 && (
              <PhaseFilter
                phases={availablePhases}
                selectedPhases={selectedPhases}
                onSelectionChange={setSelectedPhases}
                isDark={isDark}
              />
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="h-9 px-3.5 rounded-xl text-xs font-medium"
            >
              <Download className="size-3.5 mr-1.5" />
              Export
            </Button>
          </div>
        </div>

        {closedTrades.length === 0 ? (
          <Card className={cardSurface}>
            <CardContent className="py-16 text-center">
              <p
                className={`text-sm ${
                  isDark ? "text-zinc-400" : "text-neutral-500"
                }`}
              >
                No closed trades match the selected filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* 8-Card Compact KPI Grid (2 rows × 4 columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* 1. Net P&L */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Net P&amp;L
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    kpis.netPnL >= 0
                      ? isDark
                        ? "text-emerald-400"
                        : "text-[#16A34A]"
                      : isDark
                        ? "text-red-400"
                        : "text-[#DC2626]"
                  }`}
                >
                  {kpis.netPnL >= 0 ? "+" : "-"}₹
                  {formatIndianCurrency(kpis.netPnL)}
                </p>
                <div
                  className={`mt-2 flex items-center justify-between text-[11px] tabular-nums ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  <span>
                    Gross:{" "}
                    <strong
                      className={
                        kpis.grossPnL >= 0
                          ? isDark
                            ? "text-zinc-200"
                            : "text-neutral-800"
                          : "text-red-500"
                      }
                    >
                      {kpis.grossPnL >= 0 ? "+" : "-"}₹
                      {formatIndianCurrency(kpis.grossPnL)}
                    </strong>
                  </span>
                  <span>
                    Charges:{" "}
                    <strong className="text-amber-500">
                      -₹{formatIndianCurrency(kpis.totalCharges)}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 2. Win Rate */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Win Rate
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    kpis.winRate >= 50
                      ? isDark
                        ? "text-emerald-400"
                        : "text-[#16A34A]"
                      : isDark
                        ? "text-zinc-100"
                        : "text-neutral-900"
                  }`}
                >
                  {kpis.winRate.toFixed(1)}%
                </p>
                <p
                  className={`mt-2 text-[11px] font-medium tabular-nums ${
                    isDark ? "text-emerald-400" : "text-[#16A34A]"
                  }`}
                >
                  → {kpis.winCount}W / {kpis.lossCount}L (net)
                </p>
              </div>

              {/* 3. Profit Factor */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Profit Factor
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    kpis.profitFactor >= 1
                      ? isDark
                        ? "text-emerald-400"
                        : "text-[#16A34A]"
                      : isDark
                        ? "text-zinc-100"
                        : "text-neutral-900"
                  }`}
                >
                  {kpis.profitFactor === Infinity
                    ? "∞"
                    : kpis.profitFactor.toFixed(2)}
                </p>
                <p
                  className={`mt-2 text-[11px] ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  {kpis.profitFactor >= 1.5
                    ? "Strong net edge"
                    : kpis.profitFactor >= 1
                      ? "Above 1.00 breakeven"
                      : "Below 1.00 breakeven"}
                </p>
              </div>

              {/* 4. Expectancy */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Expectancy
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    kpis.expectancy >= 0
                      ? isDark
                        ? "text-emerald-400"
                        : "text-[#16A34A]"
                      : isDark
                        ? "text-red-400"
                        : "text-[#DC2626]"
                  }`}
                >
                  {kpis.expectancy >= 0 ? "+" : "-"}₹
                  {formatIndianCurrency(kpis.expectancy)}
                </p>
                <p
                  className={`mt-2 text-[11px] ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Avg net return per trade
                </p>
              </div>

              {/* 5. Current Drawdown */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Current Drawdown
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    kpis.currentDD === 0
                      ? isDark
                        ? "text-emerald-400"
                        : "text-[#16A34A]"
                      : isDark
                        ? "text-red-400"
                        : "text-[#DC2626]"
                  }`}
                >
                  {kpis.currentDD === 0
                    ? "₹0"
                    : `-₹${formatIndianCurrency(kpis.currentDD)}`}
                </p>
                <p
                  className={`mt-2 text-[11px] tabular-nums ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  {kpis.currentDD === 0
                    ? "At all-time equity peak"
                    : `Drop from +₹${formatIndianCurrency(kpis.peakEquity)} peak`}
                </p>
              </div>

              {/* 6. Max Drawdown */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Max Drawdown
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight tabular-nums ${
                    isDark ? "text-red-400" : "text-[#DC2626]"
                  }`}
                >
                  -₹{formatIndianCurrency(kpis.maxDD)}
                </p>
                <p
                  className={`mt-2 text-[11px] ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Largest peak-to-trough fall
                </p>
              </div>

              {/* 7. Best / Worst Trade (or Period) */}
              <div className={`${cardSurface} p-4`}>
                <p
                  className={`text-xs font-medium mb-1.5 ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  {bestWorstTitle}
                </p>
                <p className="text-xl font-bold tracking-tight tabular-nums">
                  <span
                    className={
                      kpis.best >= 0
                        ? isDark
                          ? "text-emerald-400"
                          : "text-[#16A34A]"
                        : "text-red-500"
                    }
                  >
                    {kpis.best >= 0 ? "+" : "-"}₹
                    {formatIndianCurrency(kpis.best)}
                  </span>
                  <span
                    className={`mx-1.5 font-normal ${
                      isDark ? "text-zinc-600" : "text-neutral-300"
                    }`}
                  >
                    /
                  </span>
                  <span
                    className={
                      kpis.worst >= 0
                        ? isDark
                          ? "text-emerald-400"
                          : "text-[#16A34A]"
                        : isDark
                          ? "text-red-400"
                          : "text-[#DC2626]"
                    }
                  >
                    {kpis.worst >= 0 ? "+" : "-"}₹
                    {formatIndianCurrency(kpis.worst)}
                  </span>
                </p>
                <p
                  className={`mt-2 text-[11px] tabular-nums ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  Net spread: ₹
                  {formatIndianCurrency(Math.abs(kpis.best - kpis.worst))}
                </p>
              </div>

              {/* 8. Total Trades + Win/Loss Proportion Bar */}
              <div
                className={`${cardSurface} p-4 flex flex-col justify-between`}
              >
                <div>
                  <p
                    className={`text-xs font-medium mb-1.5 ${
                      isDark ? "text-zinc-400" : "text-neutral-500"
                    }`}
                  >
                    Total Trades
                  </p>
                  <p
                    className={`text-2xl font-bold tracking-tight tabular-nums ${
                      isDark ? "text-zinc-100" : "text-neutral-900"
                    }`}
                  >
                    {closedTrades.length}
                  </p>
                </div>
                <div className="mt-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="text-emerald-500 font-medium">
                      {kpis.winCount}W ({kpis.winRate.toFixed(0)}%)
                    </span>
                    <span className="text-red-500 font-medium">
                      {kpis.lossCount}L ({(100 - kpis.winRate).toFixed(0)}%)
                    </span>
                  </div>
                  <div
                    className={`h-1.5 w-full rounded-full overflow-hidden flex ${
                      isDark ? "bg-zinc-800" : "bg-neutral-200"
                    }`}
                  >
                    <div
                      className="bg-emerald-500 h-full transition-all"
                      style={{ width: `${kpis.winRate}%` }}
                    />
                    <div
                      className="bg-red-500 h-full transition-all"
                      style={{ width: `${100 - kpis.winRate}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* HERO CARD: Single Chart with Top-Hanging Drawdown + Green/Red Split Equity Curve */}
            <Card className={cardSurface}>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <CardTitle
                      className={`text-base font-semibold ${
                        isDark ? "text-zinc-100" : "text-neutral-900"
                      }`}
                    >
                      Equity Curve &amp; Underwater Drawdown
                    </CardTitle>

                    {/* Compact Legend Pills */}
                    <div className="flex flex-wrap items-center gap-3.5 text-[11px] mt-1.5">
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span
                          className={
                            isDark ? "text-zinc-400" : "text-neutral-600"
                          }
                        >
                          Net Profit Zone (&gt; ₹0)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block w-2.5 h-2.5 rounded-full bg-orange-500" />
                        <span
                          className={
                            isDark ? "text-zinc-400" : "text-neutral-600"
                          }
                        >
                          Net Loss Zone (&lt; ₹0)
                        </span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500" />
                        <span
                          className={
                            isDark ? "text-zinc-400" : "text-neutral-600"
                          }
                        >
                          Drawdown (hanging from top)
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Top-Right 4 Self-Explanatory Callouts with Micro-Subtitles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 text-xs tabular-nums">
                    <div>
                      <span
                        className={`block text-[10px] font-semibold uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Peak Equity
                      </span>
                      <span className="font-bold text-sm text-emerald-500">
                        +₹{formatIndianCurrency(kpis.peakEquity)}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          isDark ? "text-zinc-500" : "text-neutral-400"
                        }`}
                      >
                        Highest net equity
                      </span>
                    </div>

                    <div>
                      <span
                        className={`block text-[10px] font-semibold uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Current Equity
                      </span>
                      <span
                        className={`font-bold text-sm ${
                          kpis.currentEquity >= 0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      >
                        {kpis.currentEquity >= 0 ? "+" : "-"}₹
                        {formatIndianCurrency(kpis.currentEquity)}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          isDark ? "text-zinc-500" : "text-neutral-400"
                        }`}
                      >
                        {kpis.currentEquity >= 0
                          ? "Cumulative net profit"
                          : "Cumulative net loss"}
                      </span>
                    </div>

                    <div>
                      <span
                        className={`block text-[10px] font-semibold uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Current Drawdown
                      </span>
                      <span
                        className={`font-bold text-sm ${
                          kpis.currentDD === 0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      >
                        {kpis.currentDD === 0
                          ? "₹0"
                          : `-₹${formatIndianCurrency(kpis.currentDD)}`}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          isDark ? "text-zinc-500" : "text-neutral-400"
                        }`}
                      >
                        {kpis.currentDD === 0
                          ? "At equity peak"
                          : "Fall from peak"}
                      </span>
                    </div>

                    <div>
                      <span
                        className={`block text-[10px] font-semibold uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Max Drawdown
                      </span>
                      <span className="font-bold text-sm text-red-500">
                        -₹{formatIndianCurrency(kpis.maxDD)}
                      </span>
                      <span
                        className={`block text-[10px] ${
                          isDark ? "text-zinc-500" : "text-neutral-400"
                        }`}
                      >
                        Worst peak-to-trough
                      </span>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 pb-5">
                {phaseSegments.length > 1 && (
                  <div className="flex mb-2 px-1">
                    {phaseSegments.map((segment, idx) => {
                      const widthPercent =
                        ((segment.endIndex - segment.startIndex + 1) /
                          unifiedEquityData.length) *
                        100;
                      return (
                        <div
                          key={idx}
                          className={`text-center px-2 py-1 text-[11px] font-medium truncate ${
                            idx % 2 === 0
                              ? isDark
                                ? "bg-zinc-800/40 text-zinc-400"
                                : "bg-neutral-100/70 text-neutral-600"
                              : isDark
                                ? "bg-zinc-900 text-zinc-500"
                                : "bg-neutral-50 text-neutral-500"
                          }`}
                          style={{ width: `${widthPercent}%` }}
                        >
                          {segment.label}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="h-[350px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={unifiedEquityData}
                      margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
                      syncId="performanceCharts"
                      onMouseMove={(e: any) => {
                        if (e && e.activeTooltipIndex !== undefined) {
                          setSharedHoverIndex(e.activeTooltipIndex);
                        }
                      }}
                      onMouseLeave={() => setSharedHoverIndex(null)}
                    >
                      <defs>
                        {/* Top-hanging Underwater Drawdown gradient */}
                        <linearGradient
                          id="v2TopDrawdownFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#EF4444"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="100%"
                            stopColor="#EF4444"
                            stopOpacity={0.04}
                          />
                        </linearGradient>

                        {/* Positive Equity gradient (above ₹0) */}
                        <linearGradient
                          id="v2EquityPosFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#10B981"
                            stopOpacity={0.24}
                          />
                          <stop
                            offset="100%"
                            stopColor="#10B981"
                            stopOpacity={0.02}
                          />
                        </linearGradient>

                        {/* Negative Equity gradient (below ₹0) */}
                        <linearGradient
                          id="v2EquityNegFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#F97316"
                            stopOpacity={0.04}
                          />
                          <stop
                            offset="100%"
                            stopColor="#F97316"
                            stopOpacity={0.2}
                          />
                        </linearGradient>
                      </defs>

                      {phaseSegments.length > 1 &&
                        phaseSegments.map((segment, idx) => (
                          <ReferenceArea
                            key={`v2-phase-bg-${idx}`}
                            yAxisId="equity"
                            x1={unifiedEquityData[segment.startIndex]?.label}
                            x2={unifiedEquityData[segment.endIndex]?.label}
                            fill={
                              idx % 2 === 0
                                ? isDark
                                  ? "#52525b"
                                  : "#e5e7eb"
                                : "transparent"
                            }
                            fillOpacity={0.06}
                          />
                        ))}

                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? "#27272a" : "#e5e5e5"}
                        opacity={0.45}
                        vertical={false}
                      />

                      <XAxis
                        dataKey="label"
                        stroke={isDark ? "#71717a" : "#a3a3a3"}
                        style={{ fontSize: "10px" }}
                        interval={equityXAxisInterval}
                        tick={{ fill: isDark ? "#a1a1aa" : "#737373" }}
                      />

                      {/* Left Y-Axis: Cumulative Equity */}
                      <YAxis
                        yAxisId="equity"
                        domain={equityDomain}
                        stroke={isDark ? "#71717a" : "#a3a3a3"}
                        style={{ fontSize: "10px" }}
                        tickFormatter={formatAxisCurrency}
                        width={60}
                        tick={{ fill: isDark ? "#a1a1aa" : "#737373" }}
                      />

                      {/* Right Y-Axis: Top-Hanging Underwater Drawdown (0 at top) */}
                      <YAxis
                        yAxisId="drawdown"
                        orientation="right"
                        domain={drawdownDomain}
                        stroke="#EF4444"
                        style={{ fontSize: "10px" }}
                        tickFormatter={formatAxisCurrency}
                        width={54}
                        tick={{ fill: isDark ? "#f87171" : "#dc2626" }}
                      />

                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) {
                            return null;
                          }
                          const d = payload[0].payload;
                          return (
                            <div
                              className={`p-3 rounded-xl border shadow-lg text-xs space-y-1.5 ${
                                isDark
                                  ? "bg-zinc-900 border-zinc-700 text-zinc-100"
                                  : "bg-white border-neutral-200 text-neutral-900"
                              }`}
                            >
                              <p className="font-semibold">{d.fullLabel}</p>
                              <div className="flex items-center justify-between gap-5">
                                <span
                                  className={
                                    isDark
                                      ? "text-zinc-400"
                                      : "text-neutral-500"
                                  }
                                >
                                  {equityPnlTimeFrame === "trades"
                                    ? "Net Trade P&L:"
                                    : "Net Period P&L:"}
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    d.periodPnL >= 0
                                      ? "text-emerald-500"
                                      : "text-red-500"
                                  }`}
                                >
                                  {d.periodPnL >= 0 ? "+" : "-"}₹
                                  {formatIndianCurrency(d.periodPnL)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-5">
                                <span
                                  className={
                                    isDark
                                      ? "text-zinc-400"
                                      : "text-neutral-500"
                                  }
                                >
                                  Cumulative Net Equity:
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    d.equity >= 0
                                      ? "text-emerald-500"
                                      : "text-red-500"
                                  }`}
                                >
                                  {d.equity >= 0 ? "+" : "-"}₹
                                  {formatIndianCurrency(d.equity)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-5">
                                <span
                                  className={
                                    isDark
                                      ? "text-zinc-400"
                                      : "text-neutral-500"
                                  }
                                >
                                  Drawdown from Peak:
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    d.drawdown === 0
                                      ? "text-emerald-500"
                                      : "text-red-500"
                                  }`}
                                >
                                  {d.drawdown === 0
                                    ? "₹0"
                                    : `-₹${formatIndianCurrency(d.drawdown)}`}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />

                      {/* Equity Zero Breakeven Reference Line */}
                      <ReferenceLine
                        yAxisId="equity"
                        y={0}
                        stroke={isDark ? "#52525b" : "#9ca3af"}
                        strokeDasharray="4 4"
                        strokeWidth={1.25}
                      />

                      {phaseBoundaries.map((boundaryIndex, idx) => (
                        <ReferenceLine
                          key={`v2-phase-line-${idx}`}
                          yAxisId="equity"
                          x={unifiedEquityData[boundaryIndex]?.label}
                          stroke="#9CA3AF"
                          strokeWidth={1}
                          strokeDasharray="4 4"
                          opacity={0.5}
                        />
                      ))}

                      {/* Top-Hanging Underwater Drawdown Area */}
                      <Area
                        yAxisId="drawdown"
                        type="monotone"
                        dataKey="drawdown"
                        baseValue={0}
                        stroke="#EF4444"
                        strokeWidth={1.5}
                        fill="url(#v2TopDrawdownFill)"
                        dot={(props: any) => {
                          if (props.index === worstDrawdownIndex) {
                            return (
                              <circle
                                key={`v2-max-dd-${props.index}`}
                                cx={props.cx}
                                cy={props.cy}
                                r={4.5}
                                fill="#DC2626"
                                stroke="#ffffff"
                                strokeWidth={2}
                              />
                            );
                          }
                          return <g key={`v2-dd-empty-${props.index}`} />;
                        }}
                        activeDot={{
                          r: 4,
                          fill: "#EF4444",
                          stroke: "#ffffff",
                          strokeWidth: 2,
                        }}
                        isAnimationActive={false}
                      />

                      {/* Positive Equity Fill (above ₹0) */}
                      <Area
                        yAxisId="equity"
                        type="monotone"
                        dataKey="equityPos"
                        baseValue={0}
                        stroke="none"
                        fill="url(#v2EquityPosFill)"
                        isAnimationActive={false}
                      />

                      {/* Negative Equity Fill (below ₹0) */}
                      <Area
                        yAxisId="equity"
                        type="monotone"
                        dataKey="equityNeg"
                        baseValue={0}
                        stroke="none"
                        fill="url(#v2EquityNegFill)"
                        isAnimationActive={false}
                      />

                      {/* Positive Equity Line (Emerald above ₹0) */}
                      <Line
                        yAxisId="equity"
                        type="monotone"
                        dataKey="equityLinePos"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={false}
                        connectNulls={false}
                        activeDot={{
                          r: 5,
                          fill: "#10B981",
                          stroke: "#ffffff",
                          strokeWidth: 2,
                        }}
                        isAnimationActive={false}
                      />

                      {/* Negative Equity Line (Orange/Coral below ₹0) */}
                      <Line
                        yAxisId="equity"
                        type="monotone"
                        dataKey="equityLineNeg"
                        stroke="#F97316"
                        strokeWidth={2.5}
                        dot={false}
                        connectNulls={false}
                        activeDot={{
                          r: 5,
                          fill: "#F97316",
                          stroke: "#ffffff",
                          strokeWidth: 2,
                        }}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 2×2 CORE ANALYTICS GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top-Left: P&L Per Trade */}
              <Card className={cardSurface}>
                <CardHeader className="pb-2">
                  <CardTitle
                    className={`text-base font-semibold ${
                      isDark ? "text-zinc-100" : "text-neutral-900"
                    }`}
                  >
                    {equityPnlTimeFrame === "trades"
                      ? "P&L Per Trade"
                      : equityPnlTimeFrame === "daily"
                        ? "P&L Per Day"
                        : equityPnlTimeFrame === "weekly"
                          ? "P&L Per Week"
                          : "P&L Per Month"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <PnLPerTradeChart
                      trades={closedTrades}
                      isDark={isDark}
                      timeFrame={equityPnlTimeFrame}
                      sharedHoverIndex={sharedHoverIndex}
                      setSharedHoverIndex={setSharedHoverIndex}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Top-Right: Avg Points Per Lot Per Trade */}
              <Card className={cardSurface}>
                <CardHeader className="pb-2">
                  <CardTitle
                    className={`text-base font-semibold ${
                      isDark ? "text-zinc-100" : "text-neutral-900"
                    }`}
                  >
                    {equityPnlTimeFrame === "trades"
                      ? "Avg Points Per Lot Per Trade"
                      : equityPnlTimeFrame === "daily"
                        ? "Avg Points Per Lot Per Day"
                        : equityPnlTimeFrame === "weekly"
                          ? "Avg Points Per Lot Per Week"
                          : "Avg Points Per Lot Per Month"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <AvgPointsPerLotChart
                      trades={closedTrades}
                      isDark={isDark}
                      timeFrame={equityPnlTimeFrame}
                      sharedHoverIndex={sharedHoverIndex}
                      setSharedHoverIndex={setSharedHoverIndex}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Bottom-Left: P&L Distribution */}
              <PnLDistributionChart trades={closedTrades} isDark={isDark} />

              {/* Bottom-Right: Expectancy Trend Per Trade */}
              <ExpectancyTrendChart trades={closedTrades} isDark={isDark} />
            </div>

            {/* DETAILED ANALYSIS — GROSS & PERFORMANCE INSIGHTS */}
            <div className="space-y-4 pt-2">
              <div className="flex items-baseline gap-2">
                <h2
                  className={`text-base font-bold tracking-tight ${
                    isDark ? "text-zinc-100" : "text-neutral-900"
                  }`}
                >
                  Detailed Analysis
                </h2>
                <span
                  className={`text-xs ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  — Gross &amp; performance insights
                </span>
              </div>

              {/* Row 1: Overall Gross Profit/Loss (30%) + Distribution (70%) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4">
                  <OverallGrossProfitLossChart
                    trades={closedTrades}
                    isDark={isDark}
                  />
                </div>
                <div className="lg:col-span-8">
                  <GrossProfitLossDistributionChart
                    trades={closedTrades}
                    isDark={isDark}
                  />
                </div>
              </div>

              {/* Row 2: Avg Winners vs Avg Losers (30%) + Distribution (70%) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4">
                  <AvgWinnersVsLosersChart
                    trades={closedTrades}
                    isDark={isDark}
                  />
                </div>
                <div className="lg:col-span-8">
                  <AvgWinnersVsLosersDistributionChart
                    trades={closedTrades}
                    isDark={isDark}
                  />
                </div>
              </div>

              {/* Row 3: Win Rate Trend */}
              <WinRateTrendChart trades={closedTrades} isDark={isDark} />
            </div>

            {/* TRADING CONTEXT ANALYTICS */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <h2
                    className={`text-base font-bold tracking-tight ${
                      isDark ? "text-zinc-100" : "text-neutral-900"
                    }`}
                  >
                    Trading Context Analytics
                  </h2>
                  <p
                    className={`text-xs ${
                      isDark ? "text-zinc-400" : "text-neutral-500"
                    }`}
                  >
                    Contextual segmentation and behavioral intelligence
                  </p>
                </div>

                <div
                  className={`flex flex-wrap items-center gap-1 p-1 rounded-xl border ${
                    isDark
                      ? "bg-zinc-900 border-zinc-800"
                      : "bg-white border-neutral-200"
                  }`}
                >
                  {(
                    [
                      { key: "weekday", label: "Weekday" },
                      { key: "dte", label: "DTE" },
                      { key: "moneyness", label: "Moneyness" },
                      { key: "timeslots", label: "Time Slots" },
                      { key: "holdduration", label: "Hold Duration" },
                      { key: "reentry", label: "Re-Entry" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setContextAnalyticsTab(tab.key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        contextAnalyticsTab === tab.key
                          ? isDark
                            ? "bg-zinc-800 text-zinc-100"
                            : "bg-neutral-900 text-white"
                          : isDark
                            ? "text-zinc-400 hover:text-zinc-200"
                            : "text-neutral-600 hover:text-neutral-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {contextAnalyticsTab === "weekday" && (
                <WeekdayAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
              {contextAnalyticsTab === "dte" && (
                <DTEAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
              {contextAnalyticsTab === "moneyness" && (
                <MoneynessAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
              {contextAnalyticsTab === "timeslots" && (
                <TimeSlotAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
              {contextAnalyticsTab === "holdduration" && (
                <HoldDurationAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
              {contextAnalyticsTab === "reentry" && (
                <ReEntryAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
