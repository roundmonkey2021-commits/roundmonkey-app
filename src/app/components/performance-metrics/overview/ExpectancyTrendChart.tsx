import React, { useState } from 'react';
import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/card';
import { Button } from '../../ui/button';
import { Trade } from '../../../hooks/useTrades';
import { calculatePnL } from '../../../utils/tradeCalculations';

interface ExpectancyTrendChartProps {
  trades: Trade[];
  isDark: boolean;
}

export function ExpectancyTrendChart({ trades, isDark }: ExpectancyTrendChartProps) {
  const [timeFrame, setTimeFrame] = useState<'weeks' | 'months'>('weeks');

  // Format currency for Indian numbering system (preserves '-' sign for negative values)
  const formatIndianCurrency = (value: number): string => {
    const sign = value < 0 ? '-' : '';
    const absValue = Math.abs(value);
    if (absValue >= 10000000) {
      return `${sign}₹${(absValue / 10000000).toFixed(2)}Cr`;
    } else if (absValue >= 100000) {
      return `${sign}₹${(absValue / 100000).toFixed(2)}L`;
    } else if (absValue >= 1000) {
      return `${sign}₹${(absValue / 1000).toFixed(2)}K`;
    }
    return `${sign}₹${absValue.toFixed(0)}`;
  };

  const formatAxisCurrency = (value: number): string => {
    if (value === 0) return '0';
    const sign = value < 0 ? '-' : '';
    const absValue = Math.abs(value);
    if (absValue >= 100000) {
      return `${sign}${(absValue / 100000).toFixed(1)}L`;
    } else if (absValue >= 1000) {
      return `${sign}${(absValue / 1000).toFixed(1)}K`;
    }
    return value.toString();
  };

  // Parse trade exit date safely in IST without UTC-midnight day shift
  const parseTradeDateIST = (dateInput: string | Date): Date => {
    if (dateInput instanceof Date) return dateInput;
    const raw = String(dateInput).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return new Date(`${raw}T00:00:00+05:30`);
    }
    return new Date(raw);
  };

  const getChartData = () => {
    const tradesByPeriod: { [key: string]: typeof trades } = {};
    const periodDates: { [key: string]: Date } = {};

    trades.forEach(trade => {
      const exitDate = parseTradeDateIST(trade.exitDate!);
      let periodKey: string;
      let bucketDate: Date;

      if (timeFrame === 'weeks') {
        // Align trading week to Monday (not Sunday)
        const weekStart = new Date(exitDate);
        const day = exitDate.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        weekStart.setDate(exitDate.getDate() + diffToMonday);
        weekStart.setHours(0, 0, 0, 0);
        bucketDate = weekStart;
        periodKey = weekStart.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          timeZone: 'Asia/Kolkata',
        });
      } else {
        bucketDate = new Date(exitDate.getFullYear(), exitDate.getMonth(), 1);
        periodKey = exitDate.toLocaleDateString('en-GB', {
          month: 'short',
          year: '2-digit',
          timeZone: 'Asia/Kolkata',
        });
      }

      if (!tradesByPeriod[periodKey]) {
        tradesByPeriod[periodKey] = [];
        periodDates[periodKey] = bucketDate;
      }
      tradesByPeriod[periodKey].push(trade);
    });

    return Object.entries(tradesByPeriod)
      .map(([period, periodTrades]) => {
        const totalPnL = periodTrades.reduce((sum, t) => sum + calculatePnL(t), 0);
        const expectancyValue = totalPnL / periodTrades.length;

        return {
          period,
          expectancy: expectancyValue,
          trades: periodTrades.length,
          totalPnL,
          sortDate: periodDates[period],
        };
      })
      .sort((a, b) => a.sortDate.getTime() - b.sortDate.getTime());
  };

  const chartData = getChartData();

  if (trades.length === 0) {
    return (
      <Card
        className={`rounded-2xl border shadow-sm ${
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'
        }`}
      >
        <CardHeader>
          <CardTitle className={isDark ? 'text-zinc-100' : 'text-neutral-900'}>
            Expectancy Trend Per Trade
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={isDark ? 'text-zinc-500' : 'text-neutral-500'}>
            No trading data available
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={`rounded-2xl border shadow-sm ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'
      }`}
    >
      <CardHeader>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle
              className={`text-lg font-semibold ${
                isDark ? 'text-zinc-100' : 'text-neutral-900'
              }`}
            >
              Expectancy Trend Per Trade
            </CardTitle>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-500'} mt-1`}>
              Average expected return per trade over time
            </p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Button
              variant={timeFrame === 'weeks' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeFrame('weeks')}
              className="h-9 px-4 rounded-xl text-xs font-medium"
            >
              Weekly
            </Button>
            <Button
              variant={timeFrame === 'months' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeFrame('months')}
              className="text-xs"
            >
              Monthly
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart
              data={chartData.filter((d, i, arr) => d.period != null && arr.findIndex(x => x.period === d.period) === i)}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <defs>
                <linearGradient id="expectancyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isDark ? '#22c55e' : '#16a34a'} stopOpacity={0.18} />
                  <stop offset="95%" stopColor={isDark ? '#22c55e' : '#16a34a'} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? '#27272a' : '#e5e5e5'}
                vertical={false}
              />
              <XAxis
                dataKey="period"
                stroke={isDark ? '#a1a1aa' : '#737373'}
                style={{ fontSize: '11px' }}
                tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
              />
              <YAxis
                stroke={isDark ? '#a1a1aa' : '#737373'}
                style={{ fontSize: '10px' }}
                tickFormatter={formatAxisCurrency}
                tick={{ fill: isDark ? '#a1a1aa' : '#737373' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#18181b' : '#ffffff',
                  border: `1px solid ${isDark ? '#3f3f46' : '#e5e5e5'}`,
                  borderRadius: '8px',
                  color: isDark ? '#fafafa' : '#09090b',
                }}
                formatter={(value: any, name: string, props: any) => {
                  if (name === 'expectancy') {
                    const numVal = Number(value);
                    const expectancyValue = `${numVal > 0 ? '+' : ''}${formatIndianCurrency(numVal)}`;
                    const tradesText = `${props.payload.trades} ${props.payload.trades === 1 ? 'trade' : 'trades'}`;
                    const totalPnl = Number(props.payload.totalPnL);
                    const pnlText = `Total P&L: ${totalPnl > 0 ? '+' : ''}${formatIndianCurrency(totalPnl)}`;
                    return [`${expectancyValue} • ${tradesText} • ${pnlText}`, 'Expectancy Per Trade'];
                  }
                  return [value, name];
                }}
              />
              <ReferenceLine
                y={0}
                stroke={isDark ? '#52525b' : '#737373'}
                strokeWidth={2}
              />
              <Area
                type="monotoneX"
                dataKey="expectancy"
                stroke="none"
                fill="url(#expectancyGradient)"
              />
              <Line
                type="monotoneX"
                dataKey="expectancy"
                stroke={isDark ? '#22c55e' : '#16a34a'}
                strokeWidth={2.5}
                dot={{ r: 3, fill: isDark ? '#22c55e' : '#16a34a' }}
                activeDot={{ r: 6, fill: isDark ? '#22c55e' : '#16a34a' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
