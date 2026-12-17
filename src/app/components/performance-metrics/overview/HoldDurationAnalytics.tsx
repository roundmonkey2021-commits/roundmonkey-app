import { useMemo, useState } from 'react';
import { Card, CardContent } from '../../ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { calculatePnL, calculatePointsCaptured } from '../../../utils/tradeCalculations';

interface HoldDurationAnalyticsProps {
  trades: any[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

interface HoldDurationPerformanceData {
  durationBucket: string;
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
}

export function HoldDurationAnalytics({ trades, isDark, formatIndianCurrency }: HoldDurationAnalyticsProps) {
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

  const holdDurationData = useMemo(() => {
    const durationBuckets = [
      '<1m',
      '1-3m',
      '3-5m',
      '5-10m',
      '10-15m',
      '15-30m',
      '30-45m',
      '45m-1h',
      '1-2h',
      '2-3h',
      '3-4h',
      '4-5h',
      '5h+',
    ];

    const bucketRanges = {
      '<1m': Array.of(0, 1),
      '1-3m': Array.of(1, 3),
      '3-5m': Array.of(3, 5),
      '5-10m': Array.of(5, 10),
      '10-15m': Array.of(10, 15),
      '15-30m': Array.of(15, 30),
      '30-45m': Array.of(30, 45),
      '45m-1h': Array.of(45, 60),
      '1-2h': Array.of(60, 120),
      '2-3h': Array.of(120, 180),
      '3-4h': Array.of(180, 240),
      '4-5h': Array.of(240, 300),
      '5h+': Array.of(300, Infinity),
    };


    const durationGroups = durationBuckets.map(bucket => {
      const [min, max] = bucketRanges[bucket as keyof typeof bucketRanges];

      const bucketTrades = trades.filter(trade => {
        const holdTime = calculateHoldTime(trade);
        if (holdTime === null) return false;
        return holdTime >= min && holdTime < max;
      });

      if (bucketTrades.length === 0) return null;

      const winners = bucketTrades.filter(t => {
        const pnl = calculatePnL(t);
        return pnl !== undefined && pnl > 0;
      });

      const losers = bucketTrades.filter(t => {
        const pnl = calculatePnL(t);
        return pnl !== undefined && pnl < 0;
      });

      const totalPnL = bucketTrades.reduce((sum, t) => {
        const pnl = calculatePnL(t);
        return sum + (pnl || 0);
      }, 0);

      const avgPnL = bucketTrades.length > 0 ? totalPnL / bucketTrades.length : 0;

      const avgWinner = winners.length > 0
        ? winners.reduce((sum, t) => sum + (calculatePnL(t) || 0), 0) / winners.length
        : 0;

      const avgLoser = losers.length > 0
        ? losers.reduce((sum, t) => sum + (calculatePnL(t) || 0), 0) / losers.length
        : 0;

      const avgPoints = bucketTrades.reduce((sum, t) => {
        const points = calculatePointsCaptured(t);
        return sum + (points || 0);
      }, 0) / bucketTrades.length;

      const avgPointsWin = winners.length > 0
        ? winners.reduce((sum, t) => sum + (calculatePointsCaptured(t) || 0), 0) / winners.length
        : 0;

      const avgPointsLoss = losers.length > 0
        ? losers.reduce((sum, t) => sum + (calculatePointsCaptured(t) || 0), 0) / losers.length
        : 0;

      const avgLotSize = bucketTrades.reduce((sum, t) => sum + (t.lotSize || 1), 0) / bucketTrades.length;

      const avgWinningLotSize = winners.length > 0
        ? winners.reduce((sum, t) => sum + (t.lotSize || 1), 0) / winners.length
        : 0;

      const avgLosingLotSize = losers.length > 0
        ? losers.reduce((sum, t) => sum + (t.lotSize || 1), 0) / losers.length
        : 0;

      return {
        durationBucket: bucket,
        trades: bucketTrades.length,
        winRate: bucketTrades.length > 0 ? (winners.length / bucketTrades.length) * 100 : 0,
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
      };
    });

    return durationGroups.filter(g => g !== null) as HoldDurationPerformanceData[];
  }, [trades]);

  // Summary cards
  const bestPerformingDuration = holdDurationData.length > 0
    ? holdDurationData.reduce((best, curr) => curr.totalPnL > best.totalPnL ? curr : best)
    : null;

  const mostActiveDuration = holdDurationData.length > 0
    ? holdDurationData.reduce((best, curr) => curr.trades > best.trades ? curr : best)
    : null;

  const highestWinRateDuration = holdDurationData.length > 0
    ? holdDurationData.reduce((best, curr) => curr.winRate > best.winRate ? curr : best)
    : null;

  // Chart data
  const chartData = holdDurationData.map(d => ({
    duration: d.durationBucket,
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
            Hold Duration Performance Context
          </h3>
          <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            How performance varies by trade holding period
          </p>
        </div>

        {/* Compact Summary Cards */}
        {holdDurationData.length > 0 && (
          <div className="mb-4 grid grid-cols-3 gap-3">
            {bestPerformingDuration && (
              <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
                <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                  Best Performing Duration
                </div>
                <div className={`mt-1 text-sm font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  {bestPerformingDuration.durationBucket}
                </div>
                <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  ₹{formatIndianCurrency(bestPerformingDuration.totalPnL)}
                </div>
              </div>
            )}
            {mostActiveDuration && (
              <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
                <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                  Most Common Duration
                </div>
                <div className={`mt-1 text-sm font-bold ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                  {mostActiveDuration.durationBucket}
                </div>
                <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  {mostActiveDuration.trades} trades
                </div>
              </div>
            )}
            {highestWinRateDuration && (
              <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'}`}>
                <div className={`text-xs uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                  Highest Win Rate
                </div>
                <div className={`mt-1 text-sm font-bold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                  {highestWinRateDuration.durationBucket}
                </div>
                <div className={`text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  {highestWinRateDuration.winRate.toFixed(1)}%
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chart Expansion Control */}
        {holdDurationData.length > 0 && (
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
        {showChart && holdDurationData.length > 0 && (
          <div className={`mb-4 p-4 rounded-md ${isDark ? 'bg-zinc-800/30' : 'bg-neutral-50'}`}>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="duration"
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
                  Hold Duration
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
              </tr>
            </thead>
            <tbody>
              {holdDurationData.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No hold duration data available
                  </td>
                </tr>
              ) : (
                <>
                  {holdDurationData.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                        idx % 2 === 0
                          ? isDark ? 'bg-zinc-900/50' : 'bg-neutral-50/50'
                          : ''
                      } hover:${isDark ? 'bg-zinc-800/50' : 'bg-neutral-100/50'} transition-colors`}
                    >
                      <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.durationBucket}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                        {item.trades}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${item.avgPnL >= 0 ? 'text-emerald-500' : 'text-red-500'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>₹{formatIndianCurrency(Math.abs(item.avgPnL))}</span>
                          {item.avgPnL < 0 && <span className="text-red-500">−</span>}
                          <button
                            onClick={() => toggleMetric(item.durationBucket, 'avgPnL')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.durationBucket, 'avgPnL') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.durationBucket, 'avgPnL') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winner:</span>
                              <span className="text-emerald-500 font-medium">₹{formatIndianCurrency(Math.abs(item.avgWinner))}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Loser:</span>
                              <span className="text-red-500 font-medium">₹{formatIndianCurrency(Math.abs(item.avgLoser))}{item.avgLoser < 0 ? '−' : ''}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums font-semibold ${item.totalPnL >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        ₹{formatIndianCurrency(Math.abs(item.totalPnL))}
                        {item.totalPnL < 0 && <span className="text-red-500 ml-1">−</span>}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgPoints.toFixed(1)}</span>
                          <button
                            onClick={() => toggleMetric(item.durationBucket, 'avgPoints')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.durationBucket, 'avgPoints') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.durationBucket, 'avgPoints') && (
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
                            onClick={() => toggleMetric(item.durationBucket, 'avgLotSize')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.durationBucket, 'avgLotSize') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.durationBucket, 'avgLotSize') && (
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
