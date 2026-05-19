import { useMemo } from 'react';
import { Card, CardContent } from '../ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { calculatePnL } from '../../utils/tradeCalculations';
import { getEmotionFieldFromTrade } from './useEmotionData';

interface Trade {
  entryEmotions?: string;
  inTradeEmotions?: string;
  exitEmotions?: string;
  postExitEmotions?: string;
  entryPremium: number;
  exitPremium?: number;
  action: string;
  [key: string]: any;
}

interface EmotionPerformanceAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionPerformanceAnalytics({ trades, isDark }: EmotionPerformanceAnalyticsProps) {
  const formatIndianCurrency = (num: number): string => {
    const absNum = Math.abs(Math.round(num));
    const numStr = absNum.toString();
    const len = numStr.length;

    if (len <= 3) return (num < 0 ? '-' : '') + numStr;

    let result = numStr.slice(-3);
    let remaining = numStr.slice(0, -3);

    while (remaining.length > 2) {
      result = remaining.slice(-2) + ',' + result;
      remaining = remaining.slice(0, -2);
    }

    if (remaining.length > 0) {
      result = remaining + ',' + result;
    }

    return (num < 0 ? '-₹' : '₹') + result;
  };

  // Aggregate performance across all emotion stages
  const performanceData = useMemo(() => {
    const emotionMetrics: Record<string, {
      trades: Trade[];
      totalPnL: number;
      wins: number;
      losses: number;
    }> = {};

    trades.forEach(trade => {
      const emotions = [
        getEmotionFieldFromTrade(trade, 'entry'),
        getEmotionFieldFromTrade(trade, 'inTrade'),
        getEmotionFieldFromTrade(trade, 'exit'),
        getEmotionFieldFromTrade(trade, 'postExit'),
      ];

      // Get unique emotions to avoid counting same trade multiple times
      const uniqueEmotions = Array.from(new Set(emotions.filter(e => e && e.trim())));
      const pnl = calculatePnL(trade) || 0;

      uniqueEmotions.forEach(emotion => {
        if (!emotionMetrics[emotion]) {
          emotionMetrics[emotion] = {
            trades: [],
            totalPnL: 0,
            wins: 0,
            losses: 0,
          };
        }

        // Only add trade once per unique emotion
        if (!emotionMetrics[emotion].trades.includes(trade)) {
          emotionMetrics[emotion].trades.push(trade);
          emotionMetrics[emotion].totalPnL += pnl;
          if (pnl > 0) emotionMetrics[emotion].wins++;
          else if (pnl < 0) emotionMetrics[emotion].losses++;
        }
      });
    });

    // Convert to array
    const emotionArray = Object.entries(emotionMetrics).map(([emotion, data]) => ({
      emotion,
      tradeCount: data.trades.length,
      totalPnL: data.totalPnL,
      avgPnL: data.trades.length > 0 ? data.totalPnL / data.trades.length : 0,
      winRate: data.trades.length > 0 ? (data.wins / data.trades.length) * 100 : 0,
      wins: data.wins,
      losses: data.losses,
    })).sort((a, b) => b.tradeCount - a.tradeCount);

    // Calculate summary insights
    const bestPerformer = emotionArray.length > 0
      ? emotionArray.reduce((best, curr) => curr.avgPnL > best.avgPnL ? curr : best)
      : null;

    const worstPerformer = emotionArray.length > 0
      ? emotionArray.reduce((worst, curr) => curr.avgPnL < worst.avgPnL ? curr : worst)
      : null;

    const mostFrequent = emotionArray.length > 0 ? emotionArray[0] : null;

    const highestWinRate = emotionArray.length > 0
      ? emotionArray.reduce((best, curr) => curr.winRate > best.winRate ? curr : best)
      : null;

    return {
      emotionArray,
      bestPerformer,
      worstPerformer,
      mostFrequent,
      highestWinRate,
    };
  }, [trades]);

  const {
    emotionArray,
    bestPerformer,
    worstPerformer,
    mostFrequent,
    highestWinRate,
  } = performanceData;

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload[0]) return null;

    const data = payload[0].payload;
    return (
      <div
        className={`rounded-lg shadow-lg p-3 border ${
          isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-neutral-200'
        }`}
        style={{ minWidth: '200px' }}
      >
        <div className={`font-semibold mb-2 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          {data.emotion}
        </div>
        <div className="space-y-1 text-xs">
          <div className={isDark ? 'text-blue-400' : 'text-blue-600'}>
            Trades: {data.tradeCount}
          </div>
          <div className={data.avgPnL >= 0 ? (isDark ? 'text-green-400' : 'text-green-600') : (isDark ? 'text-red-400' : 'text-red-600')}>
            Avg P&L: {formatIndianCurrency(data.avgPnL)}
          </div>
          <div className={isDark ? 'text-purple-400' : 'text-purple-600'}>
            Total P&L: {formatIndianCurrency(data.totalPnL)}
          </div>
          <div className={isDark ? 'text-yellow-400' : 'text-yellow-600'}>
            Win Rate: {data.winRate.toFixed(1)}%
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        {mostFrequent && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Most Frequent
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {mostFrequent.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                {mostFrequent.tradeCount} trades
              </div>
            </CardContent>
          </Card>
        )}

        {bestPerformer && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Best Performer
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {bestPerformer.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                Avg P&L: {formatIndianCurrency(bestPerformer.avgPnL)}
              </div>
            </CardContent>
          </Card>
        )}

        {worstPerformer && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Worst Performer
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {worstPerformer.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                Avg P&L: {formatIndianCurrency(worstPerformer.avgPnL)}
              </div>
            </CardContent>
          </Card>
        )}

        {highestWinRate && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Highest Win Rate
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {highestWinRate.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                {highestWinRate.winRate.toFixed(1)}%
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Performance Chart */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Emotion Performance Overview
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Average P&L by emotional state across all stages
            </p>
          </div>

          {emotionArray.length > 0 ? (
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={emotionArray}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="emotion"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                    label={{ value: 'Avg P&L', angle: -90, position: 'insideLeft', style: { fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 } }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="avgPnL" radius={[4, 4, 0, 0]}>
                    {emotionArray.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.avgPnL >= 0 ? '#10b981' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className={`py-8 text-center text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              No emotion performance data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Performance Table */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Detailed Performance Breakdown
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Comprehensive metrics by emotion
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
                  <th className={`text-left py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Emotion
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Trades
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Wins
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Losses
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Win Rate
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Avg P&L
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Total P&L
                  </th>
                </tr>
              </thead>
              <tbody>
                {emotionArray.map((item, idx) => (
                  <tr
                    key={idx}
                    className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'}`}
                  >
                    <td className={`py-2 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                      {item.emotion}
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.tradeCount}
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                      {item.wins}
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                      {item.losses}
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.winRate.toFixed(1)}%
                    </td>
                    <td className={`py-2 px-3 text-right font-medium ${
                      item.avgPnL >= 0
                        ? isDark ? 'text-green-400' : 'text-green-600'
                        : isDark ? 'text-red-400' : 'text-red-600'
                    }`}>
                      {formatIndianCurrency(item.avgPnL)}
                    </td>
                    <td className={`py-2 px-3 text-right font-medium ${
                      item.totalPnL >= 0
                        ? isDark ? 'text-green-400' : 'text-green-600'
                        : isDark ? 'text-red-400' : 'text-red-600'
                    }`}>
                      {formatIndianCurrency(item.totalPnL)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
