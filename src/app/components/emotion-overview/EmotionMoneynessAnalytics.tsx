import { useMemo } from 'react';
import { Card, CardContent } from '../ui/card';
import { getEmotionFieldFromTrade } from './useEmotionData';

interface Trade {
  symbolPrice?: number;
  strikePrice: number;
  optionType: 'call' | 'put';
  entryEmotions?: string;
  inTradeEmotions?: string;
  exitEmotions?: string;
  postExitEmotions?: string;
  [key: string]: any;
}

interface EmotionMoneynessAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionMoneynessAnalytics({ trades, isDark }: EmotionMoneynessAnalyticsProps) {
  // Calculate strike distance from ATM (negative = ITM, positive = OTM)
  const calculateStrikeDistance = (trade: Trade): number | null => {
    if (!trade.symbolPrice || !trade.strikePrice) return null;

    const diff = trade.strikePrice - trade.symbolPrice;
    const strikeDistance = Math.round(diff / 50);

    // For puts, flip the sign (what's OTM for calls is ITM for puts)
    if (trade.optionType === 'put') {
      return -strikeDistance;
    }

    return strikeDistance;
  };

  // Analyze moneyness-centric emotional behavior across all stages
  const moneynessData = useMemo(() => {
    // Granular strike-distance buckets (ordered from Deep ITM to Deep OTM)
    const moneynessBuckets = [
      'Deep ITM',
      '4 ITM',
      '3 ITM',
      '2 ITM',
      '1 ITM',
      'ATM',
      '1 OTM',
      '2 OTM',
      '3 OTM',
      '4 OTM',
      'Deep OTM',
    ];

    return moneynessBuckets.map(bucket => {
      const bucketTrades: Trade[] = [];
      const entryEmotionCounts: Record<string, number> = {};
      const inTradeEmotionCounts: Record<string, number> = {};
      const exitEmotionCounts: Record<string, number> = {};
      const postExitEmotionCounts: Record<string, number> = {};

      trades.forEach(trade => {
        const strikeDistance = calculateStrikeDistance(trade);
        if (strikeDistance === null) return;

        let moneynessBucket: string;

        if (strikeDistance <= -5) {
          moneynessBucket = 'Deep ITM';
        } else if (strikeDistance === -4) {
          moneynessBucket = '4 ITM';
        } else if (strikeDistance === -3) {
          moneynessBucket = '3 ITM';
        } else if (strikeDistance === -2) {
          moneynessBucket = '2 ITM';
        } else if (strikeDistance === -1) {
          moneynessBucket = '1 ITM';
        } else if (strikeDistance === 0) {
          moneynessBucket = 'ATM';
        } else if (strikeDistance === 1) {
          moneynessBucket = '1 OTM';
        } else if (strikeDistance === 2) {
          moneynessBucket = '2 OTM';
        } else if (strikeDistance === 3) {
          moneynessBucket = '3 OTM';
        } else if (strikeDistance === 4) {
          moneynessBucket = '4 OTM';
        } else {
          moneynessBucket = 'Deep OTM';
        }

        if (moneynessBucket === bucket) {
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
            Moneyness Emotional Context
          </h3>
          <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            How emotional behavior varies across strike selection
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Moneyness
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
              {moneynessData.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No moneyness data available
                  </td>
                </tr>
              ) : (
                moneynessData.map((item, idx) => (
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
