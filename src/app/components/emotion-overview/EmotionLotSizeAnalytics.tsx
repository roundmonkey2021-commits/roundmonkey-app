import { useMemo } from 'react';
import { Card, CardContent } from '../ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { calculatePnL } from '../../utils/tradeCalculations';
import { getEmotionFieldFromTrade } from './useEmotionData';

interface Trade {
  lotSize?: number;
  quantity?: number;
  planLotSize?: number;
  entryEmotions?: string;
  postExitEmotions?: string;
  entryPremium: number;
  exitPremium?: number;
  action: string;
  [key: string]: any;
}

interface EmotionLotSizeAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionLotSizeAnalytics({ trades, isDark }: EmotionLotSizeAnalyticsProps) {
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

  // Analyze emotion × lot size behavior (ENTRY EMOTIONS ONLY)
  const emotionLotSizeData = useMemo(() => {
    // Entry emotions analysis (initial sizing behavior)
    const entryEmotionMetrics: Record<string, {
      trades: Trade[];
      totalLots: number;
      oversizedCount: number;
      undersizedCount: number;
      totalPnL: number;
    }> = {};

    trades.forEach(trade => {
      const entryEmotion = getEmotionFieldFromTrade(trade, 'entry');
      const actualLots = trade.lotSize || trade.quantity || 0;
      const plannedLots = trade.planLotSize || 0;
      const pnl = calculatePnL(trade) || 0;

      // Entry emotions sizing
      if (entryEmotion && entryEmotion.trim()) {
        if (!entryEmotionMetrics[entryEmotion]) {
          entryEmotionMetrics[entryEmotion] = {
            trades: [],
            totalLots: 0,
            oversizedCount: 0,
            undersizedCount: 0,
            totalPnL: 0,
          };
        }
        entryEmotionMetrics[entryEmotion].trades.push(trade);
        entryEmotionMetrics[entryEmotion].totalLots += actualLots;
        entryEmotionMetrics[entryEmotion].totalPnL += pnl;

        // Check if oversized or undersized
        if (plannedLots > 0) {
          const sizeDrift = ((actualLots - plannedLots) / plannedLots) * 100;
          if (sizeDrift > 10) entryEmotionMetrics[entryEmotion].oversizedCount++;
          else if (sizeDrift < -10) entryEmotionMetrics[entryEmotion].undersizedCount++;
        }
      }
    });

    // Convert to array for charting
    const entryEmotionArray = Object.entries(entryEmotionMetrics).map(([emotion, data]) => ({
      emotion,
      avgLotSize: data.trades.length > 0 ? data.totalLots / data.trades.length : 0,
      oversizedPct: data.trades.length > 0 ? (data.oversizedCount / data.trades.length) * 100 : 0,
      undersizedPct: data.trades.length > 0 ? (data.undersizedCount / data.trades.length) * 100 : 0,
      avgPnL: data.trades.length > 0 ? data.totalPnL / data.trades.length : 0,
      tradeCount: data.trades.length,
      totalPnL: data.totalPnL,
    })).sort((a, b) => b.tradeCount - a.tradeCount);

    // Calculate summary insights
    const mostOversizedEntry = entryEmotionArray.length > 0
      ? entryEmotionArray.reduce((max, curr) => curr.avgLotSize > max.avgLotSize ? curr : max)
      : null;

    const mostDisciplinedEntry = entryEmotionArray.length > 0
      ? entryEmotionArray.reduce((min, curr) => {
          const totalDrift = curr.oversizedPct + curr.undersizedPct;
          const minDrift = min.oversizedPct + min.undersizedPct;
          return totalDrift < minDrift ? curr : min;
        })
      : null;

    const highestPnLCombo = entryEmotionArray.length > 0
      ? entryEmotionArray.reduce((max, curr) => curr.avgPnL > max.avgPnL ? curr : max)
      : null;

    const mostOversized = entryEmotionArray.length > 0
      ? entryEmotionArray.reduce((max, curr) => curr.oversizedPct > max.oversizedPct ? curr : max)
      : null;

    return {
      entryEmotionArray,
      mostOversizedEntry,
      mostDisciplinedEntry,
      highestPnLCombo,
      mostOversized,
    };
  }, [trades]);

  const {
    entryEmotionArray,
    mostOversizedEntry,
    mostDisciplinedEntry,
    highestPnLCombo,
    mostOversized,
  } = emotionLotSizeData;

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
          <div className={isDark ? 'text-purple-400' : 'text-purple-600'}>
            Avg Lot Size: {data.avgLotSize.toFixed(1)}
          </div>
          <div className={data.avgPnL >= 0 ? (isDark ? 'text-green-400' : 'text-green-600') : (isDark ? 'text-red-400' : 'text-red-600')}>
            Avg P&L: {formatIndianCurrency(data.avgPnL)}
          </div>
          <div className={isDark ? 'text-orange-400' : 'text-orange-600'}>
            Oversized: {data.oversizedPct.toFixed(1)}%
          </div>
          <div className={isDark ? 'text-yellow-400' : 'text-yellow-600'}>
            Undersized: {data.undersizedPct.toFixed(1)}%
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {mostOversizedEntry && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Largest Sizing Emotion
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {mostOversizedEntry.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                Avg: {mostOversizedEntry.avgLotSize.toFixed(1)} lots
              </div>
            </CardContent>
          </Card>
        )}

        {mostDisciplinedEntry && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Most Disciplined Sizing
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {mostDisciplinedEntry.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                Drift: {(mostDisciplinedEntry.oversizedPct + mostDisciplinedEntry.undersizedPct).toFixed(1)}%
              </div>
            </CardContent>
          </Card>
        )}

        {mostOversized && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Most Oversized Emotion
              </div>
              <div className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {mostOversized.emotion}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                Oversized: {mostOversized.oversizedPct.toFixed(1)}%
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Entry Emotions × Lot Size */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Emotional Sizing Behavior
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              How entry emotions influence lot size decisions
            </p>
          </div>

          {entryEmotionArray.length > 0 ? (
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={entryEmotionArray}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="emotion"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                    label={{ value: 'Avg Lot Size', angle: -90, position: 'insideLeft', style: { fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 } }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="avgLotSize" radius={[4, 4, 0, 0]}>
                    {entryEmotionArray.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill="#8b5cf6" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className={`py-8 text-center text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              No entry emotion data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Breakdown Table */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Emotional Sizing Breakdown
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Oversizing, undersizing, and P&L impact by emotion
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
                    Avg Lot Size
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Oversized %
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Undersized %
                  </th>
                  <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Avg P&L
                  </th>
                </tr>
              </thead>
              <tbody>
                {entryEmotionArray.map((item, idx) => (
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
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.avgLotSize.toFixed(1)}
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-orange-400' : 'text-orange-600'}`}>
                      {item.oversizedPct.toFixed(1)}%
                    </td>
                    <td className={`py-2 px-3 text-right ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`}>
                      {item.undersizedPct.toFixed(1)}%
                    </td>
                    <td className={`py-2 px-3 text-right font-medium ${
                      item.avgPnL >= 0
                        ? isDark ? 'text-green-400' : 'text-green-600'
                        : isDark ? 'text-red-400' : 'text-red-600'
                    }`}>
                      {formatIndianCurrency(item.avgPnL)}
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
