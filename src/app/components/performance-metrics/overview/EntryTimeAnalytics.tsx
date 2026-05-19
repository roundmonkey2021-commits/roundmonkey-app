import { Card, CardContent } from "../../ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { calculatePnL } from "../../../utils/tradeCalculations";
import { useState } from "react";

interface EntryTimeAnalyticsProps {
  trades: any[];
  isDark: boolean;
}

export function EntryTimeAnalytics({ trades, isDark }: EntryTimeAnalyticsProps) {
  const [granularity, setGranularity] = useState<'session' | '15min' | '3min'>('session');
  const [metricMode, setMetricMode] = useState<'pnl' | 'trades' | 'quantity'>('pnl');

  // Filter trades with valid entry times
  const tradesWithEntryTime = trades.filter(t => t.entryTime);

  // Parse time string to minutes since market open (9:15 AM)
  const parseTimeToMinutes = (timeStr: string): number => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return (hours * 60 + minutes) - (9 * 60 + 15); // Minutes since 9:15 AM
  };

  // Generate time buckets based on granularity
  const generateBuckets = () => {
    if (granularity === 'session') {
      return [
        { label: '9:15–10:00', start: 0, end: 45 },
        { label: '10:00–11:00', start: 45, end: 105 },
        { label: '11:00–12:00', start: 105, end: 165 },
        { label: '12:00–13:00', start: 165, end: 225 },
        { label: '13:00–14:00', start: 225, end: 285 },
        { label: '14:00–15:00', start: 285, end: 345 },
        { label: '15:00–15:30', start: 345, end: 375 },
      ];
    } else if (granularity === '15min') {
      const buckets = [];
      for (let i = 0; i < 375; i += 15) {
        const startHour = Math.floor((i + 555) / 60);
        const startMin = (i + 555) % 60;
        const endHour = Math.floor((i + 570) / 60);
        const endMin = (i + 570) % 60;
        buckets.push({
          label: `${String(startHour).padStart(2, '0')}:${String(startMin).padStart(2, '0')}–${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`,
          start: i,
          end: i + 15,
        });
      }
      return buckets;
    } else {
      // 3-minute view
      const buckets = [];
      for (let i = 0; i < 375; i += 3) {
        const startHour = Math.floor((i + 555) / 60);
        const startMin = (i + 555) % 60;
        const endHour = Math.floor((i + 558) / 60);
        const endMin = (i + 558) % 60;
        buckets.push({
          label: `${String(startHour).padStart(2, '0')}:${String(startMin).padStart(2, '0')}–${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`,
          start: i,
          end: i + 3,
        });
      }
      return buckets;
    }
  };

  const buckets = generateBuckets();

  // Group trades into time buckets
  const bucketData = buckets.map(bucket => {
    const bucketTrades = tradesWithEntryTime.filter(t => {
      const minutes = parseTimeToMinutes(t.entryTime);
      return minutes >= bucket.start && minutes < bucket.end;
    });

    const totalPnL = bucketTrades.reduce((sum, t) => {
      const pnl = calculatePnL(t);
      return sum + (pnl || 0);
    }, 0);

    const totalQuantity = bucketTrades.reduce((sum, t) => {
      return sum + (t.lotSize || t.quantity || 0);
    }, 0);

    const winners = bucketTrades.filter(t => {
      const pnl = calculatePnL(t);
      return pnl !== undefined && pnl > 0;
    });

    return {
      label: bucket.label,
      tradeCount: bucketTrades.length,
      pnl: totalPnL,
      quantity: totalQuantity,
      avgPnL: bucketTrades.length > 0 ? totalPnL / bucketTrades.length : 0,
      winRate: bucketTrades.length > 0 ? (winners.length / bucketTrades.length) * 100 : 0,
    };
  }).filter(b => b.tradeCount > 0); // Only show buckets with trades

  return (
    <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : ''}>
      <CardContent className="pt-6">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                Entry Time Analytics
              </h3>
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Intraday execution-time performance analysis
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Metric Mode Toggle */}
              <div className={`flex items-center gap-1 p-1 rounded-lg ${isDark ? 'bg-zinc-800' : 'bg-neutral-100'}`}>
                <button
                  onClick={() => setMetricMode('pnl')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    metricMode === 'pnl'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  P&L
                </button>
                <button
                  onClick={() => setMetricMode('trades')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    metricMode === 'trades'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Trades
                </button>
                <button
                  onClick={() => setMetricMode('quantity')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    metricMode === 'quantity'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Quantity
                </button>
              </div>

              {/* Granularity Toggle */}
              <div className={`flex items-center gap-1 p-1 rounded-lg ${isDark ? 'bg-zinc-800' : 'bg-neutral-100'}`}>
                <button
                  onClick={() => setGranularity('session')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    granularity === 'session'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Session
                </button>
                <button
                  onClick={() => setGranularity('15min')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    granularity === '15min'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  15-Min
                </button>
                <button
                  onClick={() => setGranularity('3min')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    granularity === '3min'
                      ? isDark
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-white text-neutral-900 shadow-sm'
                      : isDark
                        ? 'text-zinc-400 hover:text-zinc-200'
                        : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  3-Min
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bucketData}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
              <XAxis
                dataKey="label"
                tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: granularity === '3min' ? 9 : 11 }}
                stroke={isDark ? '#52525b' : '#d1d5db'}
                angle={granularity === '3min' ? -45 : granularity === '15min' ? -30 : 0}
                textAnchor={granularity !== 'session' ? 'end' : 'middle'}
                height={granularity === '3min' ? 80 : granularity === '15min' ? 60 : 40}
              />
              <YAxis
                tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                stroke={isDark ? '#52525b' : '#d1d5db'}
                tickFormatter={(val) => {
                  if (metricMode === 'trades' || metricMode === 'quantity') {
                    return val.toString();
                  }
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
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const data = payload[0].payload;
                  return (
                    <div className={`p-3 rounded-md ${isDark ? 'bg-zinc-800' : 'bg-white'}`}>
                      <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        Entry Time: {data.label}
                      </p>
                      <div className="space-y-1">
                        <div className="flex justify-between gap-4">
                          <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>Trades:</span>
                          <span className={`text-xs font-medium ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>{data.tradeCount}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>P&L:</span>
                          <span className={`text-xs font-medium ${data.pnl >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                            ₹{Math.round(data.pnl).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>Lots:</span>
                          <span className={`text-xs font-medium ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>{data.quantity}</span>
                        </div>
                        <div className="flex justify-between gap-4 pt-1 mt-1 border-t border-zinc-700/50">
                          <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>Avg P&L:</span>
                          <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                            ₹{Math.round(data.avgPnL).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>Win Rate:</span>
                          <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                            {data.winRate.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey={metricMode === 'pnl' ? 'pnl' : metricMode === 'trades' ? 'tradeCount' : 'quantity'}
                radius={[4, 4, 0, 0]}
                maxBarSize={granularity === '3min' ? 8 : granularity === '15min' ? 12 : 24}
              >
                {bucketData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={
                      metricMode === 'pnl'
                        ? entry.pnl >= 0 ? '#10B981' : '#EF4444'
                        : metricMode === 'trades'
                          ? '#3B82F6'
                          : '#8B5CF6'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Summary Stats - Behavioral Context */}
        <div className={`mt-4 pt-4 border-t ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
          <div className="grid grid-cols-5 gap-3 text-xs">
            <div>
              <div className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
                Most Active Window
              </div>
              <div className={`font-semibold mt-1 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                {bucketData.length > 0
                  ? bucketData.reduce((best, curr) => curr.tradeCount > best.tradeCount ? curr : best).label
                  : 'N/A'}
              </div>
            </div>
            <div>
              <div className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
                Highest P&L Window
              </div>
              <div className={`font-semibold mt-1 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                {bucketData.length > 0
                  ? bucketData.reduce((best, curr) => curr.pnl > best.pnl ? curr : best).label
                  : 'N/A'}
              </div>
            </div>
            <div>
              <div className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
                Highest Avg P&L/Trade
              </div>
              <div className={`font-semibold mt-1 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                {bucketData.length > 0
                  ? bucketData.reduce((best, curr) => curr.avgPnL > best.avgPnL ? curr : best).label
                  : 'N/A'}
              </div>
            </div>
            <div>
              <div className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
                Highest Quantity Window
              </div>
              <div className={`font-semibold mt-1 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                {bucketData.length > 0
                  ? bucketData.reduce((best, curr) => curr.quantity > best.quantity ? curr : best).label
                  : 'N/A'}
              </div>
            </div>
            <div>
              <div className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
                Active Buckets
              </div>
              <div className={`font-semibold mt-1 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                {bucketData.length}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
