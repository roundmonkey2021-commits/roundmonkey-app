import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL } from '../../utils/tradeCalculations';
import { normalizeSetupName } from './useSetupData';

interface SetupTrendChartsProps {
  trades: Trade[];
  isDark: boolean;
  granularity: 'daily' | 'weekly' | 'monthly';
}

type ChartType = 'pnl' | 'winRate' | 'expectancy' | 'count';

export function SetupTrendCharts({ trades, isDark, granularity }: SetupTrendChartsProps) {
  const [activeChart, setActiveChart] = useState<ChartType>('pnl');

  // Get top 5 setups by trade count
  const topSetups = useMemo(() => {
    const setupCounts = new Map<string, number>();
    trades.forEach(t => {
      const setup = normalizeSetupName(t.setup);
      setupCounts.set(setup, (setupCounts.get(setup) || 0) + 1);
    });

    return Array.from(setupCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([setup]) => setup);
  }, [trades]);

  const chartData = useMemo(() => {
    // Group trades by period and setup
    const periodMap = new Map<string, Map<string, Trade[]>>();

    trades.filter(t => calculatePnL(t) !== undefined).forEach(trade => {
      const setup = normalizeSetupName(trade.setup);
      if (!topSetups.includes(setup)) return;

      const exitDate = trade.exitDate ? new Date(trade.exitDate) : null;
      if (!exitDate || isNaN(exitDate.getTime())) return;

      let periodKey: string;
      if (granularity === 'daily') {
        periodKey = exitDate.toISOString().split('T')[0];
      } else if (granularity === 'weekly') {
        const weekStart = new Date(exitDate);
        weekStart.setDate(exitDate.getDate() - exitDate.getDay());
        periodKey = weekStart.toISOString().split('T')[0];
      } else {
        periodKey = `${exitDate.getFullYear()}-${String(exitDate.getMonth() + 1).padStart(2, '0')}`;
      }

      if (!periodMap.has(periodKey)) {
        periodMap.set(periodKey, new Map());
      }
      const setupMap = periodMap.get(periodKey)!;
      if (!setupMap.has(setup)) {
        setupMap.set(setup, []);
      }
      setupMap.get(setup)!.push(trade);
    });

    // Convert to chart data
    const sortedPeriods = Array.from(periodMap.keys()).sort();

    return sortedPeriods.map(period => {
      const setupMap = periodMap.get(period)!;
      const dataPoint: any = { period };

      topSetups.forEach(setup => {
        const setupTrades = setupMap.get(setup) || [];

        if (activeChart === 'pnl') {
          dataPoint[setup] = setupTrades.reduce((sum, t) => sum + calculatePnL(t)!, 0);
        } else if (activeChart === 'winRate') {
          const wins = setupTrades.filter(t => calculatePnL(t)! > 0).length;
          dataPoint[setup] = setupTrades.length > 0 ? (wins / setupTrades.length) * 100 : 0;
        } else if (activeChart === 'expectancy') {
          const totalPnL = setupTrades.reduce((sum, t) => sum + calculatePnL(t)!, 0);
          dataPoint[setup] = setupTrades.length > 0 ? totalPnL / setupTrades.length : 0;
        } else if (activeChart === 'count') {
          dataPoint[setup] = setupTrades.length;
        }
      });

      return dataPoint;
    });
  }, [trades, topSetups, activeChart, granularity]);

  const formatAxisCurrency = (num: number): string => {
    if (num === 0) return '0';
    const absNum = Math.abs(num);
    if (absNum >= 100000) {
      return `${num < 0 ? '-' : ''}${(absNum / 100000).toFixed(1)}L`;
    } else if (absNum >= 1000) {
      return `${num < 0 ? '-' : ''}${(absNum / 1000).toFixed(1)}K`;
    }
    return num.toString();
  };

  const colors = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

  const getChartTitle = () => {
    switch (activeChart) {
      case 'pnl': return 'P&L Trend by Setup';
      case 'winRate': return 'Win Rate Trend by Setup';
      case 'expectancy': return 'Expectancy Trend by Setup';
      case 'count': return 'Trade Count Trend by Setup';
    }
  };

  const getYAxisFormatter = () => {
    if (activeChart === 'winRate') {
      return (value: number) => `${value.toFixed(0)}%`;
    }
    if (activeChart === 'pnl' || activeChart === 'expectancy') {
      return formatAxisCurrency;
    }
    return (value: number) => value.toString();
  };

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <CardTitle className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            {getChartTitle()}
          </CardTitle>

          <div className="flex gap-2">
            <Button
              variant={activeChart === 'pnl' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveChart('pnl')}
              className="text-xs"
            >
              P&L
            </Button>
            <Button
              variant={activeChart === 'winRate' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveChart('winRate')}
              className="text-xs"
            >
              Win Rate
            </Button>
            <Button
              variant={activeChart === 'expectancy' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveChart('expectancy')}
              className="text-xs"
            >
              Expectancy
            </Button>
            <Button
              variant={activeChart === 'count' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveChart('count')}
              className="text-xs"
            >
              Count
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-[400px]">
          <ResponsiveContainer width="100%" height="100%">
            {activeChart === 'count' ? (
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e5e5e5'} opacity={0.3} vertical={false} />
                <XAxis
                  dataKey="period"
                  stroke={isDark ? '#a1a1aa' : '#737373'}
                  style={{ fontSize: '10px' }}
                  tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
                />
                <YAxis
                  stroke={isDark ? '#a1a1aa' : '#737373'}
                  style={{ fontSize: '10px' }}
                  tickFormatter={getYAxisFormatter()}
                  tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    border: `1px solid ${isDark ? '#3f3f46' : '#e5e5e5'}`,
                    borderRadius: '8px'
                  }}
                  labelStyle={{ color: isDark ? '#fafafa' : '#09090b', fontWeight: 'bold' }}
                />
                <Legend />
                {topSetups.map((setup, idx) => (
                  <Bar key={setup} dataKey={setup} fill={colors[idx]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            ) : (
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272a' : '#e5e5e5'} opacity={0.3} vertical={false} />
                <XAxis
                  dataKey="period"
                  stroke={isDark ? '#a1a1aa' : '#737373'}
                  style={{ fontSize: '10px' }}
                  tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
                />
                <YAxis
                  stroke={isDark ? '#a1a1aa' : '#737373'}
                  style={{ fontSize: '10px' }}
                  tickFormatter={getYAxisFormatter()}
                  tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181b' : '#ffffff',
                    border: `1px solid ${isDark ? '#3f3f46' : '#e5e5e5'}`,
                    borderRadius: '8px'
                  }}
                  labelStyle={{ color: isDark ? '#fafafa' : '#09090b', fontWeight: 'bold' }}
                />
                <Legend />
                {(activeChart === 'pnl' || activeChart === 'expectancy') && (
                  <ReferenceLine y={0} stroke={isDark ? '#52525b' : '#a3a3a3'} strokeDasharray="3 3" />
                )}
                {topSetups.map((setup, idx) => (
                  <Line
                    key={setup}
                    type="monotone"
                    dataKey={setup}
                    stroke={colors[idx]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        <p className={`text-xs mt-4 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
          Showing top 5 setups by trade volume
        </p>
      </CardContent>
    </Card>
  );
}
