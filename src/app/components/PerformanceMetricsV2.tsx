import { useState, useMemo, useEffect } from "react";
import { Download } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useTrades } from "../hooks/useTrades";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { calculatePnL } from "../utils/tradeCalculations";
import { getUniquePhases, filterTradesByPhases } from "../utils/phaseUtils";
import { PhaseFilter } from "./performance-metrics/PhaseFilter";
import { SynchronizedEquityDrawdownChart } from "./performance-metrics/overview/SynchronizedEquityDrawdownChart";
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
    const currentDDPct = peak > 0 ? (currentDD / peak) * 100 : 0;
    const maxDDPct = peak > 0 ? (maxDD / peak) * 100 : 0;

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
      currentDDPct,
      maxDD,
      maxDDPct,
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
            <h1
              className={`text-2xl font-bold tracking-tight ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              Performance Metrics
            </h1>
            <p
              className={`text-xs mt-1 ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              Comprehensive analytics of your trading performance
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
                  Net P&L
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
                  → {kpis.winCount}W / {kpis.lossCount}L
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
                    ? "Strong edge"
                    : kpis.profitFactor >= 1
                      ? "Above breakeven"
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
                    ? "At equity peak"
                    : `${kpis.currentDDPct.toFixed(1)}% below peak`}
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
                  className={`mt-2 text-[11px] tabular-nums ${
                    isDark ? "text-zinc-400" : "text-neutral-500"
                  }`}
                >
                  {kpis.peakEquity > 0
                    ? `${kpis.maxDDPct.toFixed(1)}% peak-to-trough`
                    : "Peak-to-trough drop"}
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
                  Range spread: ₹
                  {formatIndianCurrency(Math.abs(kpis.best - kpis.worst))}
                </p>
              </div>

              {/* 8. Total Trades + Win/Loss Proportion Bar */}
              <div className={`${cardSurface} p-4 flex flex-col justify-between`}>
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

            {/* HERO CARD: Equity Curve & Underwater Drawdown */}
            <Card className={cardSurface}>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <CardTitle
                    className={`text-base font-semibold ${
                      isDark ? "text-zinc-100" : "text-neutral-900"
                    }`}
                  >
                    Equity Curve & Underwater Drawdown
                  </CardTitle>

                  {/* Top-Right Peak / Current / Max Drawdown Callouts */}
                  <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
                    <div>
                      <span
                        className={`block text-[10px] uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Peak
                      </span>
                      <span className="font-bold text-emerald-500">
                        +₹{formatIndianCurrency(kpis.peakEquity)}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Current
                      </span>
                      <span
                        className={`font-bold ${
                          kpis.currentEquity >= 0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      >
                        {kpis.currentEquity >= 0 ? "+" : "-"}₹
                        {formatIndianCurrency(kpis.currentEquity)}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] uppercase tracking-wider ${
                          isDark ? "text-zinc-400" : "text-neutral-500"
                        }`}
                      >
                        Max Drawdown
                      </span>
                      <span className="font-bold text-red-500">
                        -₹{formatIndianCurrency(kpis.maxDD)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 pb-5">
                <div
                  className={`rounded-xl overflow-hidden border ${
                    isDark ? "border-zinc-800" : "border-neutral-200"
                  }`}
                >
                  <SynchronizedEquityDrawdownChart
                    trades={closedTrades}
                    isDark={isDark}
                    timeFrame={equityPnlTimeFrame}
                    sharedHoverIndex={sharedHoverIndex}
                    setSharedHoverIndex={setSharedHoverIndex}
                  />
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
                  — Gross & performance insights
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
