import { useMemo, useState } from 'react';
import { Card, CardContent } from '../../ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { calculatePnL, calculatePointsCaptured } from '../../../utils/tradeCalculations';

interface WeekdayAnalyticsProps {
  trades: any[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

interface WeekdayPerformanceData {
  weekday: string;
  trades: number;
  winRate: number;
  avgPnL: number;
  totalPnL: number;
  avgPoints: number;
  avgWinner: number;
  avgLoser: number;
  avgPointsWin: number;
  avgPointsLoss: number;
  avgLotSize: number;
  avgWinningLotSize: number;
  avgLosingLotSize: number;
  avgHoldTime: number;
  avgWinnerHoldTime: number;
  avgLoserHoldTime: number;
  avgReEntryTime: number;
  avgReEntryAfterWin: number;
  avgReEntryAfterLoss: number;
}

export function WeekdayAnalytics({ trades, isDark, formatIndianCurrency }: WeekdayAnalyticsProps) {
  const [showChart, setShowChart] = useState(false);
  const [expandedMetric, setExpandedMetric] = useState<{ row: string; metric: string } | null>(null);

  const toggleMetric = (row: string, metric: string) => {
    setExpandedMetric(prev =>
      prev?.row === row && prev?.metric === metric ? null : { row, metric }
    );
  };

  const isExpanded = (row: string, metric: string) => {
    return expandedMetric?.row === row && expandedMetric?.metric === metric;
  };
    const formatSignedRupees = (val: number): string => {
    const sign = val < 0 ? '-' : '';
    return `${sign}₹${formatIndianCurrency(Math.abs(val))}`;
  };

  // Format time duration
  const formatDuration = (minutes: number): string => {
    if (minutes < 1) return '<1m';
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  // Calculate hold time
  const calculateHoldTime = (trade: any): number | null => {
    if (!trade.entryTime || !trade.exitTime) return null;
    const entryDate = new Date(`${trade.timestamp.split('T')[0]}T${trade.entryTime}`);
    const exitDate = trade.exitDate
      ? new Date(`${trade.exitDate}T${trade.exitTime}`)
      : new Date(`${trade.timestamp.split('T')[0]}T${trade.exitTime}`);
    const diffMs = exitDate.getTime() - entryDate.getTime();
    return diffMs / (1000 * 60);
  };

  // Calculate re-entry time (intraday only) - time between previous trade exit and current trade entry
  const calculateReEntryTime = (currentTrade: any, allTrades: any[]): number | null => {
    if (!currentTrade.entryTime) return null;

    const entryDate = new Date(`${currentTrade.timestamp.split('T')[0]}T${currentTrade.entryTime}`);
    const entryDay = entryDate.toDateString();

    // Find all trades that exited BEFORE this trade's entry on the same day
    const earlierTrades = allTrades
      .filter(t => {
        if (!t.exitTime) return false;
        const exitDate = t.exitDate
          ? new Date(`${t.exitDate}T${t.exitTime}`)
          : new Date(`${t.timestamp.split('T')[0]}T${t.exitTime}`);
        return exitDate < entryDate && exitDate.toDateString() === entryDay;
      })
      .sort((a, b) => {
        const aDate = a.exitDate
          ? new Date(`${a.exitDate}T${a.exitTime}`)
          : new Date(`${a.timestamp.split('T')[0]}T${a.exitTime}`);
        const bDate = b.exitDate
          ? new Date(`${b.exitDate}T${b.exitTime}`)
          : new Date(`${b.timestamp.split('T')[0]}T${b.exitTime}`);
        return bDate.getTime() - aDate.getTime(); // Sort descending to get most recent
      });

    if (earlierTrades.length === 0) return null;

    // Get the most recent trade that exited before this entry
    const prevTrade = earlierTrades[0];
    const prevExitDate = prevTrade.exitDate
      ? new Date(`${prevTrade.exitDate}T${prevTrade.exitTime}`)
      : new Date(`${prevTrade.timestamp.split('T')[0]}T${prevTrade.exitTime}`);
    const diffMs = entryDate.getTime() - prevExitDate.getTime();
    return diffMs / (1000 * 60);
  };

  const weekdayData = useMemo(() => {
    const weekdayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

    const weekdayGroups = weekdayOrder.map(weekday => {
      const weekdayTrades = trades.filter(trade => {
        const date = new Date(trade.timestamp);
        return date.toLocaleDateString('en-US', { weekday: 'long' }) === weekday;
      });

      if (weekdayTrades.length === 0) return null;

      const winners = weekdayTrades.filter(t => {
        const pnl = calculatePnL(t);
        return pnl !== undefined && pnl > 0;
      });

      const losers = weekdayTrades.filter(t => {
        const pnl = calculatePnL(t);
        return pnl !== undefined && pnl < 0;
      });

      const totalPnL = weekdayTrades.reduce((sum, t) => {
        const pnl = calculatePnL(t);
        return sum + (pnl || 0);
      }, 0);

      const avgPnL = weekdayTrades.length > 0 ? totalPnL / weekdayTrades.length : 0;

      const avgWinner = winners.length > 0
        ? winners.reduce((sum, t) => sum + (calculatePnL(t) || 0), 0) / winners.length
        : 0;

      const avgLoser = losers.length > 0
        ? losers.reduce((sum, t) => sum + (calculatePnL(t) || 0), 0) / losers.length
        : 0;

      const avgPoints = weekdayTrades.reduce((sum, t) => {
        const points = calculatePointsCaptured(t);
        return sum + (points || 0);
      }, 0) / weekdayTrades.length;

      const avgPointsWin = winners.length > 0
        ? winners.reduce((sum, t) => sum + (calculatePointsCaptured(t) || 0), 0) / winners.length
        : 0;

      const avgPointsLoss = losers.length > 0
        ? losers.reduce((sum, t) => sum + (calculatePointsCaptured(t) || 0), 0) / losers.length
        : 0;

      const avgLotSize = weekdayTrades.reduce((sum, t) => sum + (t.lotSize || 1), 0) / weekdayTrades.length;

      const avgWinningLotSize = winners.length > 0
        ? winners.reduce((sum, t) => sum + (t.lotSize || 1), 0) / winners.length
        : 0;

      const avgLosingLotSize = losers.length > 0
        ? losers.reduce((sum, t) => sum + (t.lotSize || 1), 0) / losers.length
        : 0;

      const holdTimes = weekdayTrades.map(t => calculateHoldTime(t)).filter(t => t !== null) as number[];
      const avgHoldTime = holdTimes.length > 0
        ? holdTimes.reduce((sum, t) => sum + t, 0) / holdTimes.length
        : 0;

      const winnerHoldTimes = winners.map(t => calculateHoldTime(t)).filter(t => t !== null) as number[];
      const avgWinnerHoldTime = winnerHoldTimes.length > 0
        ? winnerHoldTimes.reduce((sum, t) => sum + t, 0) / winnerHoldTimes.length
        : 0;

      const loserHoldTimes = losers.map(t => calculateHoldTime(t)).filter(t => t !== null) as number[];
      const avgLoserHoldTime = loserHoldTimes.length > 0
        ? loserHoldTimes.reduce((sum, t) => sum + t, 0) / loserHoldTimes.length
        : 0;

      const reEntryTimes = weekdayTrades.map(t => calculateReEntryTime(t, trades)).filter(t => t !== null) as number[];
      const avgReEntryTime = reEntryTimes.length > 0
        ? reEntryTimes.reduce((sum, t) => sum + t, 0) / reEntryTimes.length
        : 0;

      const winnerReEntryTimes = winners.map(t => calculateReEntryTime(t, trades)).filter(t => t !== null) as number[];
      const avgReEntryAfterWin = winnerReEntryTimes.length > 0
        ? winnerReEntryTimes.reduce((sum, t) => sum + t, 0) / winnerReEntryTimes.length
        : 0;

      const loserReEntryTimes = losers.map(t => calculateReEntryTime(t, trades)).filter(t => t !== null) as number[];
      const avgReEntryAfterLoss = loserReEntryTimes.length > 0
        ? loserReEntryTimes.reduce((sum, t) => sum + t, 0) / loserReEntryTimes.length
        : 0;

      return {
        weekday,
        trades: weekdayTrades.length,
        winRate: weekdayTrades.length > 0 ? (winners.length / weekdayTrades.length) * 100 : 0,
        avgPnL,
        totalPnL,
        avgPoints,
        avgWinner,
        avgLoser,
        avgPointsWin,
        avgPointsLoss,
        avgLotSize,
        avgWinningLotSize,
        avgLosingLotSize,
        avgHoldTime,
        avgWinnerHoldTime,
        avgLoserHoldTime,
        avgReEntryTime,
        avgReEntryAfterWin,
        avgReEntryAfterLoss,
      };
    });

    return weekdayGroups.filter(g => g !== null) as WeekdayPerformanceData[];
  }, [trades]);

  // Summary cards
 
  const bestPerformingDay = useMemo(() => {
    const profitableDays = weekdayData.filter(d => d.totalPnL > 0);
    if (profitableDays.length === 0) return null;
    return profitableDays.reduce((best, curr) => curr.totalPnL > best.totalPnL ? curr : best);
  }, [weekdayData]);


  const mostActiveDay = weekdayData.length > 0
    ? weekdayData.reduce((best, curr) => curr.trades > best.trades ? curr : best)
    : null;

  const highestWinRateDay = weekdayData.length > 0
    ? weekdayData.reduce((best, curr) => curr.winRate > best.winRate ? curr : best)
    : null;

  // Chart data
  const chartData = weekdayData.map(d => ({
    weekday: d.weekday.substring(0, 3),
    totalPnL: d.totalPnL,
    avgPnL: d.avgPnL,
    trades: d.trades,
    winRate: d.winRate,
  }));

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardContent className="pt-6">
        <div className="mb-4">
          <h3 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            Weekday Performance Context
          </h3>
          <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            How performance varies across trading days
          </p>
        </div>

        {/* Compact Summary Cards */}
        {weekdayData.length > 0 && (
          <div className="mb-4 grid grid-cols-3 gap-3">
            <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
              <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                Best Performing Day
              </div>
              {bestPerformingDay ? (
                <>
                  <div className={`mt-1 text-sm font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                    {bestPerformingDay.weekday}
                  </div>
                  <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                    {formatSignedRupees(bestPerformingDay.totalPnL)}
                  </div>
                </>
              ) : (
                <>
                  <div className={`mt-1 text-sm font-bold ${isDark ? 'text-zinc-400' : 'text-neutral-500'}`}>
                    None yet
                  </div>
                  <div className={`text-xs ${isDark ? 'text-zinc-500' : 'text-neutral-400'}`}>
                    No profitable day yet
                  </div>
                </>
              )}
            </div>
            {mostActiveDay && (
              <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
                <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                  Most Active Day
                </div>
                <div className={`mt-1 text-sm font-bold ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                  {mostActiveDay.weekday}
                </div>
                <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  {mostActiveDay.trades} trades
                </div>
              </div>
            )}
            {highestWinRateDay && (
              <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
                <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                  Highest Win Rate
                </div>
                <div className={`mt-1 text-sm font-bold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                  {highestWinRateDay.weekday}
                </div>
                <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  {highestWinRateDay.winRate.toFixed(1)}%
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chart Expansion Control */}
        {weekdayData.length > 0 && (
          <div className="mb-3">
            <button
              onClick={() => setShowChart(!showChart)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                isDark
                  ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 border border-zinc-700'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
              }`}
            >
              {showChart ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showChart ? 'Hide Chart' : 'Show Chart'}
            </button>
          </div>
        )}

        {/* Optional Chart */}
        {showChart && weekdayData.length > 0 && (
          <div className={`mb-4 p-4 rounded-md ${isDark ? 'bg-zinc-800/30' : 'bg-neutral-50'}`}>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="weekday"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                    tickFormatter={(val) => {
                      if (Math.abs(val) >= 100000) return `${(val / 100000).toFixed(0)}L`;
                      if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(0)}K`;
                      return val.toString();
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#27272a' : '#fff',
                      border: `1px solid ${isDark ? '#3f3f46' : '#e5e7eb'}`,
                      borderRadius: '6px',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="totalPnL" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.totalPnL >= 0 ? '#10B981' : '#EF4444'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Primary Contextual Analytics Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Weekday
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Trades
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Win Rate
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg P&L
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Total P&L
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg Pts (Net)
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg Lot Size
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg Hold
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg Re-Entry
                </th>
              </tr>
            </thead>
            <tbody>
              {weekdayData.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No weekday data available
                  </td>
                </tr>
              ) : (
                <>
                  {weekdayData.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                        idx % 2 === 0
                          ? isDark ? 'bg-zinc-900/50' : 'bg-neutral-50/50'
                          : ''
                      } hover:${isDark ? 'bg-zinc-800/50' : 'bg-neutral-100/50'} transition-colors`}
                    >
                      <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.weekday}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                        {item.trades}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${item.avgPnL >= 0 ? 'text-emerald-500' : 'text-red-500'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{formatSignedRupees(item.avgPnL)}</span>
                          <button
                            onClick={() => toggleMetric(item.weekday, 'avgPnL')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.weekday, 'avgPnL') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.weekday, 'avgPnL') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winner:</span>
                              <span className="text-emerald-500 font-medium">₹{formatIndianCurrency(Math.abs(item.avgWinner))}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Loser:</span>
                              <span className="text-red-500 font-medium">{formatSignedRupees(item.avgLoser)}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums font-semibold ${item.totalPnL >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {formatSignedRupees(item.totalPnL)}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgPoints.toFixed(1)}</span>
                          <button
                            onClick={() => toggleMetric(item.weekday, 'avgPoints')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.weekday, 'avgPoints') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.weekday, 'avgPoints') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Points Win:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgPointsWin.toFixed(1)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Points Loss:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgPointsLoss.toFixed(1)}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgLotSize.toFixed(1)}</span>
                          <button
                            onClick={() => toggleMetric(item.weekday, 'avgLotSize')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.weekday, 'avgLotSize') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.weekday, 'avgLotSize') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winning Lot:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgWinningLotSize.toFixed(1)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Losing Lot:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgLosingLotSize.toFixed(1)}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgHoldTime > 0 ? formatDuration(item.avgHoldTime) : '—'}</span>
                          {item.avgHoldTime > 0 && (
                            <button
                              onClick={() => toggleMetric(item.weekday, 'avgHoldTime')}
                              className={`p-0.5 rounded border transition-all ${
                                isDark
                                  ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                  : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              {isExpanded(item.weekday, 'avgHoldTime') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                        {isExpanded(item.weekday, 'avgHoldTime') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winner Hold:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{formatDuration(item.avgWinnerHoldTime)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Loser Hold:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{formatDuration(item.avgLoserHoldTime)}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgReEntryTime > 0 ? formatDuration(item.avgReEntryTime) : '—'}</span>
                          {item.avgReEntryTime > 0 && (
                            <button
                              onClick={() => toggleMetric(item.weekday, 'avgReEntry')}
                              className={`p-0.5 rounded border transition-all ${
                                isDark
                                  ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                  : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              {isExpanded(item.weekday, 'avgReEntry') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                        {isExpanded(item.weekday, 'avgReEntry') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>After Win:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgReEntryAfterWin > 0 ? formatDuration(item.avgReEntryAfterWin) : '—'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>After Loss:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgReEntryAfterLoss > 0 ? formatDuration(item.avgReEntryAfterLoss) : '—'}</span>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
