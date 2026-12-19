import { useMemo } from 'react';
import { X } from 'lucide-react';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL } from '../../utils/tradeCalculations';
import { normalizeSetupName } from './useSetupData';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';

interface SetupDrilldownDrawerProps {
  setup: string | null;
  trades: Trade[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
  onClose: () => void;
}

const getTradeSortTs = (t: any): number => {
  if (t.timestamp) {
    const ts = new Date(t.timestamp).getTime();
    if (!isNaN(ts)) return ts;
  }
  const d = t.exitDate || t.entryDate;
  const tm = t.exitTime || t.entryTime || '00:00';
  if (d) {
    const dt = new Date(`${d}T${tm.length === 5 ? `${tm}:00` : tm}`);
    if (!isNaN(dt.getTime())) return dt.getTime();
  }
  return 0;
};

const formatTradeIST = (t: any): string => {
  if (t.timestamp) {
    const dt = new Date(t.timestamp);
    if (!isNaN(dt.getTime())) {
      return dt.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
  }
  return `${t.entryDate || ''} ${t.entryTime || ''}`.trim();
};

export function SetupDrilldownDrawer({ setup, trades, isDark, formatIndianCurrency, onClose }: SetupDrilldownDrawerProps) {
  const setupTrades = useMemo(() => {
    if (!setup) return [];
    return trades
      .filter(t => normalizeSetupName(t.setup) === setup && calculatePnL(t) !== undefined)
      .sort((a, b) => getTradeSortTs(a) - getTradeSortTs(b));
  }, [setup, trades]);

  const equityCurveData = useMemo(() => {
    let cumulative = 0;
    return setupTrades.map((t, idx) => {
      cumulative += calculatePnL(t)!;
      return {
        trade: idx + 1,
        equity: Math.round(cumulative),
        pnl: Math.round(calculatePnL(t)!)
      };
    });
  }, [setupTrades]);

  const pnlDistribution = useMemo(() => {
    const pnls = setupTrades.map(t => calculatePnL(t)!);
    const max = Math.max(...pnls);
    const min = Math.min(...pnls);
    const bucketSize = (max - min) / 10;

    const buckets: { range: string; count: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const start = min + i * bucketSize;
      const end = start + bucketSize;
      const count = pnls.filter(p => p >= start && p < end).length;
      buckets.push({
        range: `₹${formatIndianCurrency(Math.round(start))}`,
        count
      });
    }
    return buckets;
  }, [setupTrades, formatIndianCurrency]);

  const recentTrades = useMemo(() => {
    return [...setupTrades].reverse().slice(0, 10);
  }, [setupTrades]);

  if (!setup) return null;

  const wins = setupTrades.filter(t => calculatePnL(t)! > 0);
  const losses = setupTrades.filter(t => calculatePnL(t)! < 0);
  const totalPnL = setupTrades.reduce((sum, t) => sum + calculatePnL(t)!, 0);
  const avgPnL = setupTrades.length > 0 ? totalPnL / setupTrades.length : 0;
  const winRate = (wins.length / setupTrades.length) * 100;

  const bestTrade = Math.max(...setupTrades.map(t => calculatePnL(t)!));
  const worstTrade = Math.min(...setupTrades.map(t => calculatePnL(t)!));

  return (
    <div
      className={`fixed inset-y-0 right-0 w-full md:w-[600px] lg:w-[800px] shadow-2xl z-50 overflow-y-auto ${
        isDark ? 'bg-zinc-950 border-l border-zinc-800' : 'bg-white border-l border-neutral-200'
      }`}
    >
      {/* Header */}
      <div className={`sticky top-0 z-10 px-6 py-4 border-b ${isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-neutral-200'}`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className={`text-xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              {setup}
            </h2>
            <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Detailed setup analysis
            </p>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-lg ${isDark ? 'hover:bg-zinc-800' : 'hover:bg-neutral-100'} transition-colors`}
          >
            <X className={`w-5 h-5 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`p-4 rounded-lg ${isDark ? 'bg-zinc-900' : 'bg-neutral-50'}`}>
            <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mb-1`}>Total Trades</div>
            <div className={`text-2xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>{setupTrades.length}</div>
          </div>
          <div className={`p-4 rounded-lg ${isDark ? 'bg-zinc-900' : 'bg-neutral-50'}`}>
            <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mb-1`}>Win Rate</div>
            <div className={`text-2xl font-bold ${winRate >= 50 ? 'text-green-600' : 'text-orange-600'}`}>{winRate.toFixed(1)}%</div>
          </div>
          <div className={`p-4 rounded-lg ${isDark ? 'bg-zinc-900' : 'bg-neutral-50'}`}>
            <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mb-1`}>Avg P&L</div>
            <div className={`text-2xl font-bold ${avgPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              ₹{formatIndianCurrency(avgPnL)}
            </div>
          </div>
          <div className={`p-4 rounded-lg ${isDark ? 'bg-zinc-900' : 'bg-neutral-50'}`}>
            <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mb-1`}>Total P&L</div>
            <div className={`text-2xl font-bold ${totalPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              ₹{formatIndianCurrency(totalPnL)}
            </div>
          </div>
        </div>

        {/* Equity Curve */}
        <div className={`p-4 rounded-lg border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
          <h3 className={`text-sm font-bold mb-4 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>Equity Curve</h3>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={equityCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e5e5e5'} />
                <XAxis dataKey="trade" stroke={isDark ? '#a1a1aa' : '#737373'} style={{ fontSize: '10px' }} />
                <YAxis stroke={isDark ? '#a1a1aa' : '#737373'} style={{ fontSize: '10px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    border: `1px solid ${isDark ? '#3f3f46' : '#e5e5e5'}`
                  }}
                />
                <Line type="monotone" dataKey="equity" stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* P&L Distribution */}
        <div className={`p-4 rounded-lg border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
          <h3 className={`text-sm font-bold mb-4 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>P&L Distribution</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pnlDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e5e5e5'} />
                <XAxis dataKey="range" stroke={isDark ? '#a1a1aa' : '#737373'} style={{ fontSize: '10px' }} />
                <YAxis stroke={isDark ? '#a1a1aa' : '#737373'} style={{ fontSize: '10px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    border: `1px solid ${isDark ? '#3f3f46' : '#e5e5e5'}`
                  }}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Best & Worst Trades */}
        <div className="grid grid-cols-2 gap-4">
          <div className={`p-4 rounded-lg border ${isDark ? 'bg-green-900/10 border-green-900/20' : 'bg-green-50 border-green-200'}`}>
            <div className={`text-xs font-medium mb-2 ${isDark ? 'text-green-400' : 'text-green-700'}`}>Best Trade</div>
            <div className="text-2xl font-bold text-green-600">+₹{formatIndianCurrency(bestTrade)}</div>
          </div>
          <div className={`p-4 rounded-lg border ${isDark ? 'bg-red-900/10 border-red-900/20' : 'bg-red-50 border-red-200'}`}>
            <div className={`text-xs font-medium mb-2 ${isDark ? 'text-red-400' : 'text-red-700'}`}>Worst Trade</div>
            <div className="text-2xl font-bold text-red-600">₹{formatIndianCurrency(worstTrade)}</div>
          </div>
        </div>

        {/* Recent Trades */}
        <div className={`p-4 rounded-lg border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
          <h3 className={`text-sm font-bold mb-4 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>Recent Trades (Last 10)</h3>
          <div className="space-y-2">
            {recentTrades.map((trade, idx) => {
              const pnl = calculatePnL(trade)!;
              return (
                <div
                  key={trade.id}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    isDark ? 'bg-zinc-800/50' : 'bg-neutral-50'
                  }`}
                >
                  <div className="flex-1">
                    <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      {formatTradeIST(trade)} • {trade.symbol}
                    </div>
                  </div>
                  <div className={`text-sm font-semibold ${pnl >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {pnl >= 0 ? '+' : ''}₹{formatIndianCurrency(pnl)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
