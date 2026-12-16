import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Button } from "./ui/button";
import { ChevronDown } from "lucide-react";
import { GrossProfitLossDistributionChart } from "./performance-metrics/overview/GrossProfitLossDistributionChart";
import { OverallGrossProfitLossChart } from "./performance-metrics/overview/OverallGrossProfitLossChart";
import { AvgWinnersVsLosersDistributionChart } from "./performance-metrics/overview/AvgWinnersVsLosersDistributionChart";
import { AvgWinnersVsLosersChart } from "./performance-metrics/overview/AvgWinnersVsLosersChart";
import { PnLPerTradeChart } from "./performance-metrics/overview/PnLPerTradeChart";
import { AvgPointsPerLotChart } from "./performance-metrics/overview/AvgPointsPerLotChart";
import { WinRateTrendChart } from "./performance-metrics/overview/WinRateTrendChart";
import { ExpectancyTrendChart } from "./performance-metrics/overview/ExpectancyTrendChart";
import { SynchronizedEquityDrawdownChart } from "./performance-metrics/overview/SynchronizedEquityDrawdownChart";
import { PnLDistributionChart } from "./performance-metrics/overview/PnLDistributionChart";
import { PhaseFilter } from "./performance-metrics/PhaseFilter";
import { WeekdayAnalytics } from "./performance-metrics/overview/WeekdayAnalytics";
import { DTEAnalytics } from "./performance-metrics/overview/DTEAnalytics";
import { HoldDurationAnalytics } from "./performance-metrics/overview/HoldDurationAnalytics";
import { TimeSlotAnalytics } from "./performance-metrics/overview/TimeSlotAnalytics";
import { MoneynessAnalytics } from "./performance-metrics/overview/MoneynessAnalytics";
import { ReEntryAnalytics } from "./performance-metrics/overview/ReEntryAnalytics";

interface PerformanceMetricsOverviewProps {
  closedTrades: any[];
  isDark: boolean;
  equityPnlTimeFrame: "trades" | "daily" | "weekly" | "monthly";
  setEquityPnlTimeFrame: (
    timeFrame: "trades" | "daily" | "weekly" | "monthly",
  ) => void;
  sharedHoverIndex: number | null;
  setSharedHoverIndex: (index: number | null) => void;
  equityStats: {
    peakEquity: number;
    currentEquity: number;
    currentDrawdown: number;
    maxDrawdown: number;
  };
  bestWorstLabels: {
    best: string;
    worst: string;
  };
  bestValue: number;
  worstValue: number;
  formatIndianCurrency: (num: number) => string;
  isDetailedAnalysisOpen: boolean;
  setIsDetailedAnalysisOpen: (isOpen: boolean) => void;
  // Summary stats
  closedTradesLength: number;
  winRate: number;
  winningTradesLength: number;
  losingTradesLength: number;
  grossPnL: number;
  totalCharges: number;
  netPnL: number;
  profitFactor: number;
  expectancy: number;
  peakPnL: number;
  currentDrawdown: number;
  maxDrawdown: number;
  lowestPoint: number;
  // Phase filtering
  availablePhases: string[];
  selectedPhases: string[];
  onPhaseSelectionChange: (phases: string[]) => void;
}

export function PerformanceMetricsOverview({
  closedTrades,
  isDark,
  equityPnlTimeFrame,
  setEquityPnlTimeFrame,
  sharedHoverIndex,
  setSharedHoverIndex,
  equityStats,
  bestWorstLabels,
  bestValue,
  worstValue,
  formatIndianCurrency,
  isDetailedAnalysisOpen,
  setIsDetailedAnalysisOpen,
  closedTradesLength,
  winRate,
  winningTradesLength,
  losingTradesLength,
  grossPnL,
  totalCharges,
  netPnL,
  profitFactor,
  expectancy,
  peakPnL,
  currentDrawdown,
  maxDrawdown,
  lowestPoint,
  availablePhases,
  selectedPhases,
  onPhaseSelectionChange,
}: PerformanceMetricsOverviewProps) {
  const [contextAnalyticsTab, setContextAnalyticsTab] = useState<'weekday' | 'dte' | 'moneyness' | 'timeslots' | 'holdduration' | 'reentry'>('weekday');

  return (
    <div
      className={`min-h-screen ${isDark ? "bg-black" : "bg-zinc-50"}`}
    >
<div className="w-full px-0 py-0">
        <div className="space-y-10">
          {/* Redesigned KPI Section - Multi-row Layout with Grouping */}

<div className="mb-4">
 
</div>

          {closedTrades.length > 0 && (
            <div className="space-y-4 mb-8">
              {/* Row 1: Performance (Primary) */}
              <div
                className="grid gap-4 mb-6"
                style={{
                  gridTemplateColumns:
                    "minmax(320px,2fr) 1fr 1fr 1fr",
                }}
              >
                {/* Net P&L - Dominant Card with Gross P&L & Charges Breakdown */}
                <div
                  className={`rounded-2xl border shadow-sm p-6 h-full flex flex-col justify-between ${
                    isDark
                      ? "bg-zinc-900 border-zinc-800"
                      : "bg-white border-neutral-200"
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                    >
                      Net P&L (After Charges)
                    </p>
                    <p
                      className={`text-4xl font-bold tracking-tight leading-none ${netPnL >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                    >
                      {netPnL >= 0 ? "+" : "-"}₹
                      {formatIndianCurrency(Math.abs(netPnL))}
                    </p>
                  </div>
                  <div
                    className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${
                      isDark
                        ? "border-zinc-800 text-zinc-400"
                        : "border-neutral-100 text-neutral-500"
                    }`}
                  >
                    <span>
                      Gross:{" "}
                      <span
                        className={`font-semibold ${
                          grossPnL >= 0
                            ? isDark
                              ? "text-zinc-200"
                              : "text-neutral-800"
                            : isDark
                              ? "text-red-400"
                              : "text-red-600"
                        }`}
                      >
                        {grossPnL >= 0 ? "+" : "-"}₹
                        {formatIndianCurrency(Math.abs(grossPnL))}
                      </span>
                    </span>
                    <span>
                      Est. Charges:{" "}
                      <span
                        className={`font-semibold ${
                          isDark ? "text-amber-400" : "text-amber-600"
                        }`}
                      >
                        -₹{formatIndianCurrency(Math.abs(totalCharges))}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Win Rate */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Win Rate
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${winRate >= 50 ? (isDark ? "text-green-500" : "text-[#16A34A]") : "text-orange-600"}`}
                  >
                    {winRate.toFixed(1)}%
                  </p>
                  <div className="flex items-baseline gap-1 mt-2">
                    <span
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-green-500" : "text-[#16A34A]"}`}
                    >
                      {winningTradesLength}W
                    </span>
                    <span
                      className={`text-[11px] ${isDark ? "text-zinc-500" : "text-neutral-500"}`}
                    >
                      /
                    </span>
                    <span
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-red-500" : "text-[#DC2626]"}`}
                    >
                      {losingTradesLength}L
                    </span>
                  </div>
                </div>

                {/* Profit Factor */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Profit Factor
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${profitFactor >= 1 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                  >
                    {profitFactor === Infinity
                      ? "∞"
                      : profitFactor.toFixed(2)}
                  </p>
                </div>

                {/* Expectancy */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Expectancy
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${expectancy >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                  >
                    {expectancy >= 0 ? "+" : "-"}₹
                    {formatIndianCurrency(Math.abs(expectancy))}
                  </p>
                </div>
              </div>

              {/* Row 2: Risk (Secondary) */}
              <div className="grid md:grid-cols-3 gap-4 mb-8 items-stretch">
                {/* Current Drawdown */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Current Drawdown
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${currentDrawdown === 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : "text-[#F59E0B]"}`}
                  >
                    {currentDrawdown === 0
                      ? "₹0"
                      : `-₹${formatIndianCurrency(currentDrawdown)}`}
                  </p>
                </div>

                {/* Max Drawdown */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Max Drawdown
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${isDark ? "text-red-400" : "text-[#EF4444]"}`}
                  >
                    -₹{formatIndianCurrency(maxDrawdown)}
                  </p>
                </div>

                {/* Lowest Point */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Lowest Point
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${lowestPoint >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                  >
                    {lowestPoint >= 0 ? "+" : "-"}₹
                    {formatIndianCurrency(
                      Math.abs(lowestPoint),
                    )}
                  </p>
                </div>
              </div>

              {/* Row 3: Context (Tertiary) */}
              <div className="grid grid-cols-2 gap-4">
                {/* Total Trades */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Total Trades
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
                  >
                    {closedTradesLength}
                  </p>
                </div>

                {/* Peak P&L */}
                <div
                  className={`rounded-2xl border shadow-sm p-5 ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-neutral-200"}`}
                >
                  <p
                    className={`text-xs font-medium mb-3 tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Peak P&L
                  </p>
                  <p
                    className={`text-3xl font-semibold leading-none ${peakPnL >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                  >
                    {peakPnL >= 0 ? "+" : "-"}₹
                    {formatIndianCurrency(Math.abs(peakPnL))}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* HERO SECTION: Equity & Drawdown */}
          {closedTrades.length > 0 && (
            <Card
              className={`rounded-2xl border shadow-sm ${
                isDark
                  ? "bg-zinc-900 border-zinc-800"
                  : "bg-white border-neutral-200"
              }`}
            >
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <CardTitle
                    className={`text-lg font-semibold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
                  >
                    Equity Curve
                  </CardTitle>
                  <div className="flex gap-2 flex-wrap items-center">
                    {/* Phase Filter */}
                    {availablePhases.length > 0 && (
                      <PhaseFilter
                        phases={availablePhases}
                        selectedPhases={selectedPhases}
                        onSelectionChange={
                          onPhaseSelectionChange
                        }
                        isDark={isDark}
                      />
                    )}

                    {/* Time Frame Controls */}
                    <Button
                      variant={
                        equityPnlTimeFrame === "trades"
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      onClick={() =>
                        setEquityPnlTimeFrame("trades")
                      }
                      className="h-9 px-4 text-xs font-medium rounded-xl"
                    >
                      Trades
                    </Button>
                    <Button
                      variant={
                        equityPnlTimeFrame === "daily"
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      onClick={() =>
                        setEquityPnlTimeFrame("daily")
                      }
                      className="h-9 px-4 text-xs font-medium rounded-xl"
                    >
                      Daily
                    </Button>
                    <Button
                      variant={
                        equityPnlTimeFrame === "weekly"
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      onClick={() =>
                        setEquityPnlTimeFrame("weekly")
                      }
                      className="h-9 px-4 text-xs font-medium rounded-xl"
                    >
                      Weekly
                    </Button>
                    <Button
                      variant={
                        equityPnlTimeFrame === "monthly"
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      onClick={() =>
                        setEquityPnlTimeFrame("monthly")
                      }
                      className="h-9 px-4 text-xs font-medium rounded-xl"
                    >
                      Monthly
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 pt-0 pb-6">
                {/* Compact Context Stats Row */}
                <div
                  className={`grid md:grid-cols-4 gap-4 px-1 pb-2 border-b ${
                    isDark
                      ? "border-zinc-800"
                      : "border-neutral-200"
                  }`}
                >
                  <div className="rounded-xl px-3 py-2">
                    <p
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"} mb-1`}
                    >
                      Peak Equity
                    </p>
                    <p
                      className={`text-lg font-bold ${equityStats.peakEquity >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                    >
                      {equityStats.peakEquity >= 0 ? "+" : ""}₹
                      {formatIndianCurrency(
                        Math.abs(equityStats.peakEquity),
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl px-3 py-2">
                    <p
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"} mb-1`}
                    >
                      Current Equity
                    </p>
                    <p
                      className={`text-lg font-bold ${equityStats.currentEquity >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                    >
                      ₹
                      {formatIndianCurrency(
                        equityStats.currentEquity,
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl px-3 py-2">
                    <p
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"} mb-1`}
                    >
                      Max Drawdown
                    </p>
                    <p
                      className={`text-lg font-bold ${isDark ? "text-red-400" : "text-[#EF4444]"}`}
                    >
                      ₹
                      {formatIndianCurrency(
                        equityStats.maxDrawdown,
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl px-3 py-2">
                    <p
                      className={`text-xs font-medium tracking-wide ${isDark ? "text-zinc-400" : "text-neutral-500"} mb-1`}
                    >
                      {bestWorstLabels.best}
                    </p>
                    <p
                      className={`text-lg font-bold ${bestValue >= 0 ? (isDark ? "text-green-500" : "text-[#16A34A]") : isDark ? "text-red-500" : "text-[#DC2626]"}`}
                    >
                      {bestValue >= 0 ? "+" : ""}₹
                      {formatIndianCurrency(
                        Math.abs(bestValue),
                      )}
                    </p>
                  </div>
                </div>

                {/* Equity & Drawdown Chart - Enhanced Hero */}
                <div
                  className={`rounded-2xl overflow-hidden border ${
                    isDark
                      ? "border-zinc-800"
                      : "border-neutral-200"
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
          )}

          {/* CORE PERFORMANCE: Always Visible */}
          {closedTrades.length > 0 && (
       <div className="space-y-5">
              {/* Row 1: P&L per Trade (Outcome Layer) - Primary */}
              <Card
                className={
                  isDark
                    ? "bg-zinc-900 border-zinc-800"
                    : "bg-white border-neutral-200"
                }
              >
                <CardHeader>
                  <CardTitle
                    className={`text-lg font-semibold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
                  >
                    {equityPnlTimeFrame === "trades"
                      ? "P&L Per Trade"
                      : equityPnlTimeFrame === "daily"
                        ? "P&L Per Day"
                        : equityPnlTimeFrame === "weekly"
                          ? "P&L Per Week"
                          : "P&L Per Month"}
                  </CardTitle>
                  <p
                    className={`text-[11px] ${isDark ? "text-zinc-400" : "text-neutral-500"} mt-1`}
                  >
                    Outcome — influenced by position size
                  </p>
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

              {/* Row 2: Avg Points per Trade (Consistency Layer) - Secondary */}
              <Card
                className={
                  isDark
                    ? "bg-zinc-900 border-zinc-800"
                    : "bg-white border-neutral-200"
                }
              >
                <CardHeader>
                  <CardTitle
                    className={`text-lg font-semibold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
                  >
                    {equityPnlTimeFrame === "trades"
                      ? "Avg Points Per Lot Per Trade"
                      : equityPnlTimeFrame === "daily"
                        ? "Avg Points Per Lot Per Day"
                        : equityPnlTimeFrame === "weekly"
                          ? "Avg Points Per Lot Per Week"
                          : "Avg Points Per Lot Per Month"}
                  </CardTitle>
                  <p
                    className={`text-[11px] ${isDark ? "text-zinc-400" : "text-neutral-500"} mt-1`}
                  >
                    Execution consistency — independent of size
                  </p>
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

              {/* Row 3: P&L Distribution (Full Width) */}
              <PnLDistributionChart
                trades={closedTrades}
                isDark={isDark}
              />
            </div>
          )}

          {/* COLLAPSIBLE SECTION: Detailed Analysis */}
          {closedTrades.length > 0 && (
            <div
              className={`rounded-2xl border shadow-sm overflow-hidden ${
                isDark
                  ? "bg-zinc-900 border-zinc-800"
                  : "bg-white border-neutral-200"
              }`}
            >
              {/* Collapsible Header */}
              <button
                onClick={() =>
                  setIsDetailedAnalysisOpen(
                    !isDetailedAnalysisOpen,
                  )
                }
                className={`w-full px-6 py-5 flex items-center justify-between hover:${isDark ? "bg-zinc-800/50" : "bg-neutral-50"} transition-colors rounded-xl`}
              >
                <div className="text-left">
                  <h3
                    className={`rounded-2xl font-semibold tracking-tight ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
                  >
                    Detailed Analysis
                  </h3>
                  <p
                    className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-500"} mt-0.5`}
                  >
                    {isDetailedAnalysisOpen
                      ? "Hide advanced performance insights"
                      : "Show 6 additional insights"}
                  </p>
                </div>
                <ChevronDown
                  className={`w-5 h-5 ${isDark ? "text-zinc-400" : "text-neutral-500"} transition-transform duration-300 ${isDetailedAnalysisOpen ? "rotate-180" : ""}`}
                />
              </button>

              {/* Collapsible Content */}
              <div
                className={`transition-all duration-300 ease-in-out overflow-hidden ${isDetailedAnalysisOpen ? "max-h-[10000px] opacity-100" : "max-h-0 opacity-0"}`}
              >
                <div className="p-6 pt-0 space-y-5">
                  {/* Group 1: Distribution Deep Dive */}
                  <div className="flex gap-4">
                    {/* Overall Gross Profit and Loss - 30% */}
                    <div className="w-[30%]">
                      <OverallGrossProfitLossChart
                        trades={closedTrades}
                        isDark={isDark}
                      />
                    </div>

                    {/* Daily Gross Profit vs Loss Distribution - 70% */}
                    <div className="w-[70%]">
                      <GrossProfitLossDistributionChart
                        trades={closedTrades}
                        isDark={isDark}
                      />
                    </div>
                  </div>

                  {/* Group 2: Risk vs Reward */}
                  <div className="flex gap-4">
                    {/* Avg Winners vs Avg Losers - 30% */}
                    <div className="w-[30%]">
                      <AvgWinnersVsLosersChart
                        trades={closedTrades}
                        isDark={isDark}
                      />
                    </div>

                    {/* Average Profit vs Loss Distribution - 70% */}
                    <div className="w-[70%]">
                      <AvgWinnersVsLosersDistributionChart
                        trades={closedTrades}
                        isDark={isDark}
                      />
                    </div>
                  </div>

                  {/* Group 3: Performance Trends */}
                  <div className="space-y-4">
                    {/* Expectancy Trend (full width) */}
                    <ExpectancyTrendChart
                      trades={closedTrades}
                      isDark={isDark}
                    />

                    {/* Win Rate Trend (full width) */}
                    <WinRateTrendChart
                      trades={closedTrades}
                      isDark={isDark}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Trading Context Analytics - Always Visible */}
          {closedTrades.length > 0 && (
            <div className="space-y-4 mt-10">
              <div className="flex items-end justify-between mb-6">
                <div className={isDark ? 'text-zinc-100' : 'text-neutral-900'}>
                  <h2 className="text-2xl font-semibold mb-1 tracking-tight">Trading Context Analytics</h2>
                  <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Contextual segmentation and behavioral intelligence
                  </p>
                </div>

                {/* Analytics Mode Tabs */}
                <div className={`flex items-center gap-1 p-1 rounded-lg ${isDark ? 'bg-zinc-900 border border-zinc-800' : 'bg-neutral-50 border border-neutral-200'}`}>
                  <button
                    onClick={() => setContextAnalyticsTab('weekday')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'weekday'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Weekday
                  </button>
                  <button
                    onClick={() => setContextAnalyticsTab('dte')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'dte'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    DTE
                  </button>
                  <button
                    onClick={() => setContextAnalyticsTab('moneyness')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'moneyness'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Moneyness
                  </button>
                  <button
                    onClick={() => setContextAnalyticsTab('timeslots')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'timeslots'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Time Slots
                  </button>
                  <button
                    onClick={() => setContextAnalyticsTab('holdduration')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'holdduration'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Avg Hold Duration
                  </button>
                  <button
                    onClick={() => setContextAnalyticsTab('reentry')}
                    className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                      contextAnalyticsTab === 'reentry'
                        ? isDark
                          ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                          : 'bg-white text-neutral-900 shadow-sm border border-neutral-300'
                        : isDark
                          ? 'text-zinc-400 hover:text-zinc-200'
                          : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Avg Re-Entry
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              {contextAnalyticsTab === 'weekday' && (
                <WeekdayAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}

              {contextAnalyticsTab === 'dte' && (
                <DTEAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}

              {contextAnalyticsTab === 'moneyness' && (
                <MoneynessAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}

              {contextAnalyticsTab === 'timeslots' && (
                <TimeSlotAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}

              {contextAnalyticsTab === 'holdduration' && (
                <HoldDurationAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}

              {contextAnalyticsTab === 'reentry' && (
                <ReEntryAnalytics
                  trades={closedTrades}
                  isDark={isDark}
                  formatIndianCurrency={formatIndianCurrency}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}