import { useMemo } from 'react';
import { Card, CardContent } from '../ui/card';
import { getEmotionFieldFromTrade } from './useEmotionData';

interface Trade {
  timestamp: string;
  expiryDate: string;
  entryEmotions?: string;
  inTradeEmotions?: string;
  exitEmotions?: string;
  postExitEmotions?: string;
  [key: string]: any;
}

interface EmotionDTEAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionDTEAnalytics({ trades, isDark }: EmotionDTEAnalyticsProps) {
  // Calculate trading days between two dates (excluding weekends)
  const calculateTradingDays = (entryDate: Date, expiryDate: Date): number => {
    const start = new Date(entryDate);
    const end = new Date(expiryDate);

    // Reset time to start of day for accurate comparison
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    let tradingDays = 0;
    const current = new Date(start);

    while (current < end) {
      const dayOfWeek = current.getDay();
      // Count only weekdays (Monday=1 to Friday=5)
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        tradingDays++;
      }
      current.setDate(current.getDate() + 1);
    }

    return tradingDays;
  };

  // Get the nearest weekly expiry date from all trades
  const getNearestWeeklyExpiry = (allTrades: Trade[], referenceDate: Date): Date | null => {
    const uniqueExpiries = Array.from(new Set(allTrades.map(t => t.expiryDate)))
      .map(d => new Date(d))
      .filter(d => d >= referenceDate)
      .sort((a, b) => a.getTime() - b.getTime());

    return uniqueExpiries.length > 0 ? uniqueExpiries[0] : null;
  };

  // Analyze DTE-centric emotional behavior across all stages
  const dteData = useMemo(() => {
    const dteBuckets = ['0 DTE', '1 DTE', '2 DTE', '3 DTE', '4 DTE', 'Next Expiry Cycle'];

    return dteBuckets.map(bucket => {
      const bucketTrades: Trade[] = [];
      const entryEmotionCounts: Record<string, number> = {};
      const inTradeEmotionCounts: Record<string, number> = {};
      const exitEmotionCounts: Record<string, number> = {};
      const postExitEmotionCounts: Record<string, number> = {};

      trades.forEach(trade => {
        const entryDate = new Date(trade.timestamp);
        const expiryDate = new Date(trade.expiryDate);

        // Calculate trading days to expiry
        const tradingDaysToExpiry = calculateTradingDays(entryDate, expiryDate);

        // Find the nearest weekly expiry for this trade's entry date
        const nearestWeeklyExpiry = getNearestWeeklyExpiry(trades, entryDate);

        // Determine if this trade is for the current weekly expiry or next cycle
        const isCurrentWeekExpiry = nearestWeeklyExpiry &&
          expiryDate.toDateString() === nearestWeeklyExpiry.toDateString();

        let dteBucket: string;

        // If this is NOT the current week's expiry, it's Next Expiry Cycle
        if (!isCurrentWeekExpiry && tradingDaysToExpiry > 4) {
          dteBucket = 'Next Expiry Cycle';
        } else {
          // Categorize based on trading days remaining
          if (tradingDaysToExpiry === 0) dteBucket = '0 DTE';
          else if (tradingDaysToExpiry === 1) dteBucket = '1 DTE';
          else if (tradingDaysToExpiry === 2) dteBucket = '2 DTE';
          else if (tradingDaysToExpiry === 3) dteBucket = '3 DTE';
          else if (tradingDaysToExpiry === 4) dteBucket = '4 DTE';
          else dteBucket = 'Next Expiry Cycle';
        }

        if (dteBucket === bucket) {
          bucketTrades.push(trade);

          // Count emotions per stage
          const entryEmotion = getEmotionFieldFromTrade(trade, 'entry');
          const inTradeEmotion = getEmotionFieldFromTrade(trade, 'inTrade');
          const exitEmotion = getEmotionFieldFromTrade(trade, 'exit');
          const postExitEmotion = getEmotionFieldFromTrade(trade, 'postExit');

          if (entryEmotion && entryEmotion.trim()) {
            entryEmotionCounts[entryEmotion] = (entryEmotionCounts[entryEmotion] || 0) + 1;
          }
          if (inTradeEmotion && inTradeEmotion.trim()) {
            inTradeEmotionCounts[inTradeEmotion] = (inTradeEmotionCounts[inTradeEmotion] || 0) + 1;
          }
          if (exitEmotion && exitEmotion.trim()) {
            exitEmotionCounts[exitEmotion] = (exitEmotionCounts[exitEmotion] || 0) + 1;
          }
          if (postExitEmotion && postExitEmotion.trim()) {
            postExitEmotionCounts[postExitEmotion] = (postExitEmotionCounts[postExitEmotion] || 0) + 1;
          }
        }
      });

      // Get top 2-3 dominant emotions per stage
      const getDominant = (counts: Record<string, number>, limit = 3) =>
        Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, limit)
          .map(([emotion]) => emotion);

      return {
        bucket,
        tradeCount: bucketTrades.length,
        entryEmotions: getDominant(entryEmotionCounts),
        inTradeEmotions: getDominant(inTradeEmotionCounts),
        exitEmotions: getDominant(exitEmotionCounts),
        postExitEmotions: getDominant(postExitEmotionCounts),
      };
    }).filter(data => data.tradeCount > 0); // Hide empty buckets
  }, [trades]);

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardContent className="pt-6">
        <div className="mb-4">
          <h3 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            DTE Emotional Context
          </h3>
          <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            How emotional behavior varies by trading days to expiry
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  DTE
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Trades
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Dominant Entry Emotions
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Dominant In-Trade Emotions
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Dominant Exit Emotions
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Dominant Post-Exit Emotions
                </th>
              </tr>
            </thead>
            <tbody>
              {dteData.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No DTE data available
                  </td>
                </tr>
              ) : (
                dteData.map((item, idx) => (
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
                    <td className={`py-2.5 px-3 text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.entryEmotions.length > 0 ? item.entryEmotions.join(', ') : '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.inTradeEmotions.length > 0 ? item.inTradeEmotions.join(', ') : '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.exitEmotions.length > 0 ? item.exitEmotions.join(', ') : '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-xs ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {item.postExitEmotions.length > 0 ? item.postExitEmotions.join(', ') : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
