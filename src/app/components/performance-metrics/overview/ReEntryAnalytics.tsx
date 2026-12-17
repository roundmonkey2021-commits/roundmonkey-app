import { useMemo, useState } from 'react';
import { Card, CardContent } from '../../ui/card';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { calculatePnL, calculatePointsCaptured } from '../../../utils/tradeCalculations';


interface ReEntryAnalyticsProps {
  trades: any[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

export function ReEntryAnalytics({ trades, isDark, formatIndianCurrency }: ReEntryAnalyticsProps) {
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

  const formatDuration = (minutes: number): string => {
    if (minutes < 1) return '<1m';
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };


  // Analyze re-entry patterns across time buckets
  const reEntryData = useMemo(() => {
    const buckets = [
      { label: '<1m', min: 0, max: 1 },
      { label: '1-2m', min: 1, max: 2 },
      { label: '2-3m', min: 2, max: 3 },
      { label: '3-5m', min: 3, max: 5 },
      { label: '5-10m', min: 5, max: 10 },
      { label: '10-15m', min: 10, max: 15 },
      { label: '15-30m', min: 15, max: 30 },
      { label: '30-45m', min: 30, max: 45 },
      { label: '45m-1h', min: 45, max: 60 },
      { label: '1-2h', min: 60, max: 120 },
      { label: '2-3h', min: 120, max: 180 },
      { label: '3h+', min: 180, max: Infinity },
    ];


    return buckets.map(bucket => {
      const bucketTrades: any[] = [];
      let totalPnL = 0;
      let totalPoints = 0;
      let totalLotSize = 0;
      let wins = 0;
      let totalWinnerPnL = 0;
      let totalLoserPnL = 0;
      let totalWinPoints = 0;
      let totalLossPoints = 0;
      let totalWinLotSize = 0;
      let totalLossLotSize = 0;
      let totalHoldTime = 0;
      let totalWinnerHoldTime = 0;
      let totalLoserHoldTime = 0;
      let totalReEntryTime = 0;
      let totalReEntryAfterWin = 0;
      let totalReEntryAfterLoss = 0;
      let reEntriesAfterWin = 0;
      let reEntriesAfterLoss = 0;

      trades.forEach(trade => {
        const reEntryTime = calculateReEntryTime(trade, trades);
        if (reEntryTime === null) return;

        if (reEntryTime >= bucket.min && reEntryTime < bucket.max) {
          bucketTrades.push(trade);

          const pnl = calculatePnL(trade) || 0;
          const points = calculatePointsCaptured(trade) || 0;
          const lotSize = trade.lotSize || 1;
          const isWin = pnl > 0;

          totalPnL += pnl;
          totalPoints += points;
          totalLotSize += lotSize;
          totalReEntryTime += reEntryTime;

          if (isWin) {
            wins++;
            totalWinnerPnL += pnl;
            totalWinPoints += points;
            totalWinLotSize += lotSize;
          } else {
            totalLoserPnL += pnl;
            totalLossPoints += points;
            totalLossLotSize += lotSize;
          }

          // Calculate hold time properly using date + time
          if (trade.entryTime && trade.exitTime) {
            const entry = new Date(`${trade.timestamp.split('T')[0]}T${trade.entryTime}`).getTime();
            const exit = trade.exitDate
              ? new Date(`${trade.exitDate}T${trade.exitTime}`).getTime()
              : new Date(`${trade.timestamp.split('T')[0]}T${trade.exitTime}`).getTime();
            const holdMinutes = (exit - entry) / (1000 * 60);
            if (holdMinutes >= 0) {
              totalHoldTime += holdMinutes;
              if (isWin) {
                totalWinnerHoldTime += holdMinutes;
              } else {
                totalLoserHoldTime += holdMinutes;
              }
            }
          }

          // Find the previous trade using proper entry/exit timestamps
          const currentEntry = new Date(`${trade.timestamp.split('T')[0]}T${trade.entryTime}`);
          const currentDate = currentEntry.toDateString();
          const previousTrades = trades.filter(t => {
            if (!t.exitTime) return false;
            const exitDt = t.exitDate
              ? new Date(`${t.exitDate}T${t.exitTime}`)
              : new Date(`${t.timestamp.split('T')[0]}T${t.exitTime}`);
            return exitDt.toDateString() === currentDate && exitDt < currentEntry;
          });

          if (previousTrades.length > 0) {
            const lastTrade = previousTrades.reduce((latest, t) => {
              const latestExit = latest.exitDate
                ? new Date(`${latest.exitDate}T${latest.exitTime}`).getTime()
                : new Date(`${latest.timestamp.split('T')[0]}T${latest.exitTime}`).getTime();
              const currentExit = t.exitDate
                ? new Date(`${t.exitDate}T${t.exitTime}`).getTime()
                : new Date(`${t.timestamp.split('T')[0]}T${t.exitTime}`).getTime();
              return currentExit > latestExit ? t : latest;
            });

            const prevWasWin = (calculatePnL(lastTrade) || 0) > 0;

            if (prevWasWin) {
              totalReEntryAfterWin += reEntryTime;
              reEntriesAfterWin++;
            } else {
              totalReEntryAfterLoss += reEntryTime;
              reEntriesAfterLoss++;
            }
          }
        }
      });

      const tradeCount = bucketTrades.length;
      const winRate = tradeCount > 0 ? (wins / tradeCount) * 100 : 0;

      return {
        bucket: bucket.label,
        tradeCount,
        winRate,
        avgPnL: tradeCount > 0 ? totalPnL / tradeCount : 0,
        totalPnL,
        avgPoints: tradeCount > 0 ? totalPoints / tradeCount : 0,
        avgLotSize: tradeCount > 0 ? totalLotSize / tradeCount : 0,
        avgWinnerPnL: wins > 0 ? totalWinnerPnL / wins : 0,
        avgLoserPnL: (tradeCount - wins) > 0 ? totalLoserPnL / (tradeCount - wins) : 0,
        avgWinPoints: wins > 0 ? totalWinPoints / wins : 0,
        avgLossPoints: (tradeCount - wins) > 0 ? totalLossPoints / (tradeCount - wins) : 0,
        avgWinLotSize: wins > 0 ? totalWinLotSize / wins : 0,
        avgLossLotSize: (tradeCount - wins) > 0 ? totalLossLotSize / (tradeCount - wins) : 0,
        avgHoldDuration: tradeCount > 0 ? totalHoldTime / tradeCount : 0,
        avgWinnerHoldDuration: wins > 0 ? totalWinnerHoldTime / wins : 0,
        avgLoserHoldDuration: (tradeCount - wins) > 0 ? totalLoserHoldTime / (tradeCount - wins) : 0,
        avgReEntryTime: tradeCount > 0 ? totalReEntryTime / tradeCount : 0,
        avgReEntryAfterWin: reEntriesAfterWin > 0 ? totalReEntryAfterWin / reEntriesAfterWin : 0,
        avgReEntryAfterLoss: reEntriesAfterLoss > 0 ? totalReEntryAfterLoss / reEntriesAfterLoss : 0,
      };
    }).filter(data => data.tradeCount > 0);
  }, [trades]);

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const allReEntries = trades.filter(t => calculateReEntryTime(t, trades) !== null);
    const totalReEntries = allReEntries.length;

    let totalReEntryTime = 0;
    let quickReEntries = 0;

    allReEntries.forEach(t => {
      const reEntryTime = calculateReEntryTime(t, trades);
      if (reEntryTime !== null) {
        totalReEntryTime += reEntryTime;
        if (reEntryTime < 15) quickReEntries++;
      }
    });

    return {
      totalReEntries,
      avgReEntryTime: totalReEntries > 0 ? totalReEntryTime / totalReEntries : 0,
      quickReEntryRate: totalReEntries > 0 ? (quickReEntries / totalReEntries) * 100 : 0,
    };
  }, [trades]);


  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className={`text-xs uppercase tracking-wide mb-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              Total Re-Entries
            </div>
            <div className={`font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              {summaryStats.totalReEntries}
            </div>
          </CardContent>
        </Card>

        <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className={`text-xs uppercase tracking-wide mb-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              Avg Re-Entry Time
            </div>
            <div className={`font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              {formatDuration(Math.round(summaryStats.avgReEntryTime))}
            </div>
          </CardContent>
        </Card>

        <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
          <CardContent className="pt-4 pb-3 px-4">
            <div className={`text-xs uppercase tracking-wide mb-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              Quick Re-Entry Rate
            </div>
            <div className={`font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              {summaryStats.quickReEntryRate.toFixed(1)}%
              <span className={`text-xs ml-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                (&lt;15m)
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Optional Chart Section */}
      <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
        <CardContent className="pt-4 pb-3 px-4">
          <button
            onClick={() => setShowChart(!showChart)}
            className={`flex items-center gap-2 text-sm font-medium transition-colors ${
              isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {showChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {showChart ? 'Hide' : 'Show'} Re-Entry Time Distribution Chart
          </button>

          {showChart && (
            <div className={`mt-4 pt-4 border-t ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
              <div className={`text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'} text-center py-8`}>
                Chart visualization coming soon
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Primary Analytics Table */}
      <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Re-Entry Time Contextual Analytics
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Performance metrics grouped by intraday re-entry time
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                  <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Re-Entry Time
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
                    Avg Points
                  </th>
                  <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Avg Lot Size
                  </th>
                  <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Avg Hold Duration
                  </th>
                  <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Avg Re-Entry
                  </th>
                </tr>
              </thead>
              <tbody>
                {reEntryData.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                    >
                      No re-entry data available
                    </td>
                  </tr>
                ) : (
                  reEntryData.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                        idx % 2 === 0
                          ? isDark ? 'bg-zinc-900/50' : 'bg-neutral-50/50'
                          : ''
                      } hover:${isDark ? 'bg-zinc-800/50' : 'bg-neutral-100/50'} transition-colors`}
                    >
                      <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.bucket}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                        {item.tradeCount}
                      </td>
                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>

                      <td className={`py-2.5 px-3 text-right tabular-nums ${item.avgPnL >= 0 ? 'text-emerald-500' : 'text-red-500'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>₹{formatIndianCurrency(Math.abs(item.avgPnL))}</span>
                          {item.avgPnL < 0 && <span className="text-red-500">−</span>}
                          <button
                            onClick={() => toggleMetric(item.bucket, 'avgPnL')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.bucket, 'avgPnL') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.bucket, 'avgPnL') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winner:</span>
                              <span className="text-emerald-500 font-medium">₹{formatIndianCurrency(Math.abs(item.avgWinnerPnL))}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Loser:</span>
                              <span className="text-red-500 font-medium">₹{formatIndianCurrency(Math.abs(item.avgLoserPnL))}{item.avgLoserPnL < 0 ? '−' : ''}</span>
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
                            onClick={() => toggleMetric(item.bucket, 'avgPoints')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.bucket, 'avgPoints') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.bucket, 'avgPoints') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Points Win:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgWinPoints.toFixed(1)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Points Loss:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgLossPoints.toFixed(1)}</span>
                            </div>
                          </div>
                        )}
                      </td>

                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgLotSize.toFixed(1)}</span>
                          <button
                            onClick={() => toggleMetric(item.bucket, 'avgLotSize')}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                          >
                            {isExpanded(item.bucket, 'avgLotSize') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        </div>
                        {isExpanded(item.bucket, 'avgLotSize') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winning Lot:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgWinLotSize.toFixed(1)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Losing Lot:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{item.avgLossLotSize.toFixed(1)}</span>
                            </div>
                          </div>
                        )}
                      </td>

                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgHoldDuration >= 0 ? formatDuration(item.avgHoldDuration) : '—'}</span>
                          {item.avgHoldDuration >= 0 && (
                            <button
                              onClick={() => toggleMetric(item.bucket, 'avgHoldTime')}
                              className={`p-0.5 rounded border transition-all ${
                                isDark
                                  ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                  : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              {isExpanded(item.bucket, 'avgHoldTime') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                        {isExpanded(item.bucket, 'avgHoldTime') && (
                          <div className={`absolute right-0 top-full mt-1 z-50 ${
                            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-300'
                          } border rounded-md shadow-lg p-2 text-xs whitespace-nowrap`}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Winner Hold:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{formatDuration(item.avgWinnerHoldDuration)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={isDark ? 'text-zinc-400' : 'text-neutral-500'}>Avg Loser Hold:</span>
                              <span className={`${isDark ? 'text-zinc-200' : 'text-neutral-700'} font-medium`}>{formatDuration(item.avgLoserHoldDuration)}</span>
                            </div>
                          </div>
                        )}
                      </td>

                      <td className={`py-2.5 px-3 text-right tabular-nums ${isDark ? 'text-zinc-300' : 'text-neutral-700'} relative`}>
                        <div className="flex items-center justify-end gap-1.5">
                          <span>{item.avgReEntryTime > 0 ? formatDuration(item.avgReEntryTime) : '—'}</span>
                          {item.avgReEntryTime > 0 && (
                            <button
                              onClick={() => toggleMetric(item.bucket, 'avgReEntry')}
                              className={`p-0.5 rounded border transition-all ${
                                isDark
                                  ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                  : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                              }`}
                            >
                              {isExpanded(item.bucket, 'avgReEntry') ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                        {isExpanded(item.bucket, 'avgReEntry') && (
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
