import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { SetupMetrics } from './useSetupData';

interface SetupLeaderboardProps {
  metrics: SetupMetrics[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
  onSetupClick: (setup: string) => void;
}

type SortKey = keyof SetupMetrics | 'totalPnL';

export function SetupLeaderboard({ metrics, isDark, formatIndianCurrency, onSetupClick }: SetupLeaderboardProps) {
  const [sortColumn, setSortColumn] = useState<SortKey>('trades');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const getTotalPnL = (setup: SetupMetrics): number => {
    return typeof (setup as any).totalPnL === 'number'
      ? (setup as any).totalPnL
      : setup.avgPnL * setup.trades;
  };

  const handleSort = (column: SortKey) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }
  };

  const sortedMetrics = [...metrics].sort((a, b) => {
    if (sortColumn === 'totalPnL') {
      const aTotal = getTotalPnL(a);
      const bTotal = getTotalPnL(b);
      return sortDirection === 'asc' ? aTotal - bTotal : bTotal - aTotal;
    }

    const aValue = a[sortColumn];
    const bValue = b[sortColumn];

    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return sortDirection === 'asc'
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }

    if (Array.isArray(aValue) || Array.isArray(bValue)) {
      return 0;
    }

    return sortDirection === 'asc'
      ? (aValue as number) - (bValue as number)
      : (bValue as number) - (aValue as number);
  });

  const getSortIcon = (column: SortKey) => {
    if (sortColumn !== column) return null;
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  const formatHoldTime = (minutes: number): string => {
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const renderMiniChart = (pnls: number[]) => {
    if (pnls.length === 0) return null;

    const max = Math.max(...pnls.map(Math.abs));

    return (
      <div className="flex items-end gap-[1px] h-8 w-24">
        {pnls.map((pnl, idx) => {
          const height = max > 0 ? (Math.abs(pnl) / max) * 100 : 0;
          const isPositive = pnl >= 0;

          return (
            <div
              key={idx}
              className={`flex-1 ${isPositive ? 'bg-green-500' : 'bg-red-500'} opacity-75 rounded-[1px]`}
              style={{ height: `${height}%`, minHeight: '2px' }}
              title={`Trade ${idx + 1}: ₹${formatIndianCurrency(pnl)}`}
            />
          );
        })}
      </div>
    );
  };

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader>
        <CardTitle className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Setup Leaderboard
        </CardTitle>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
          Click any row to drill into setup details
        </p>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th
                  className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('setup')}
                >
                  Setup {getSortIcon('setup') && <span className="ml-1">{getSortIcon('setup')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('trades')}
                >
                  Trades {getSortIcon('trades') && <span className="ml-1">{getSortIcon('trades')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('totalPnL')}
                >
                  Total P&amp;L {getSortIcon('totalPnL') && <span className="ml-1">{getSortIcon('totalPnL')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('winRate')}
                >
                  Win Rate {getSortIcon('winRate') && <span className="ml-1">{getSortIcon('winRate')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgPnL')}
                >
                  Avg PnL {getSortIcon('avgPnL') && <span className="ml-1">{getSortIcon('avgPnL')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgPointsNet')}
                >
                  Avg Pts (Net) {getSortIcon('avgPointsNet') && <span className="ml-1">{getSortIcon('avgPointsNet')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgPointsWin')}
                >
                  Avg Pts (Win) {getSortIcon('avgPointsWin') && <span className="ml-1">{getSortIcon('avgPointsWin')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgPointsLoss')}
                >
                  Avg Pts (Loss) {getSortIcon('avgPointsLoss') && <span className="ml-1">{getSortIcon('avgPointsLoss')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgWin')}
                >
                  Avg Win {getSortIcon('avgWin') && <span className="ml-1">{getSortIcon('avgWin')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgLoss')}
                >
                  Avg Loss {getSortIcon('avgLoss') && <span className="ml-1">{getSortIcon('avgLoss')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('profitFactor')}
                >
                  PF {getSortIcon('profitFactor') && <span className="ml-1">{getSortIcon('profitFactor')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('expectancy')}
                >
                  Expectancy {getSortIcon('expectancy') && <span className="ml-1">{getSortIcon('expectancy')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('avgHoldTime')}
                >
                  Avg Hold {getSortIcon('avgHoldTime') && <span className="ml-1">{getSortIcon('avgHoldTime')}</span>}
                </th>
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('plannedRate')}
                >
                  Planned % {getSortIcon('plannedRate') && <span className="ml-1">{getSortIcon('plannedRate')}</span>}
                </th>
                <th className={`text-center py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Last 10
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedMetrics.length === 0 ? (
                <tr>
                  <td
                    colSpan={15}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No setup data available
                  </td>
                </tr>
              ) : (
                sortedMetrics.map((setup, idx) => {
                  const totalPnL = getTotalPnL(setup);
                  return (
                    <tr
                      key={`${setup.setup}-${idx}`}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                        idx % 2 === 0
                          ? isDark
                            ? 'bg-zinc-900'
                            : 'bg-white'
                          : isDark
                          ? 'bg-zinc-900/50'
                          : 'bg-neutral-50/50'
                      } hover:${isDark ? 'bg-zinc-800' : 'bg-neutral-100'} cursor-pointer transition-colors`}
                      onClick={() => onSetupClick(setup.setup)}
                    >
                      <td className={`py-3 px-3 text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                        {setup.setup}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {setup.trades}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right font-semibold tabular-nums ${totalPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {totalPnL >= 0 ? '+' : ''}₹{formatIndianCurrency(totalPnL)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right font-medium ${setup.winRate >= 50 ? 'text-green-600' : 'text-orange-600'}`}>
                        {setup.winRate.toFixed(1)}%
                      </td>
                      <td className={`py-3 px-3 text-sm text-right font-medium ${setup.avgPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {setup.avgPnL >= 0 ? '+' : ''}₹{formatIndianCurrency(setup.avgPnL)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${setup.avgPointsNet >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {setup.avgPointsNet >= 0 ? '+' : ''}{setup.avgPointsNet.toFixed(2)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                        +{setup.avgPointsWin.toFixed(2)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                        {setup.avgPointsLoss.toFixed(2)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                        ₹{formatIndianCurrency(setup.avgWin)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                        ₹{formatIndianCurrency(Math.abs(setup.avgLoss))}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${setup.profitFactor >= 1 ? 'text-green-600' : 'text-red-600'}`}>
                        {setup.profitFactor === Infinity ? '∞' : setup.profitFactor.toFixed(2)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${setup.expectancy >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        ₹{formatIndianCurrency(Math.abs(setup.expectancy))}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {formatHoldTime(setup.avgHoldTime)}
                      </td>
                      <td className={`py-3 px-3 text-sm text-right ${setup.plannedRate >= 70 ? 'text-green-600' : setup.plannedRate >= 50 ? 'text-orange-600' : 'text-red-600'}`}>
                        {setup.plannedRate.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 flex justify-center">
                        {renderMiniChart(setup.last10Trades)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
