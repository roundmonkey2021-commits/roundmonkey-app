import { useMemo } from 'react';
import { Card, CardContent } from '../ui/card';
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
  timestamp: string;
  [key: string]: any;
}

interface EmotionTransitionsAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionTransitionsAnalytics({ trades, isDark }: EmotionTransitionsAnalyticsProps) {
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

  // Analyze emotional transitions
  const transitionsData = useMemo(() => {
    // Sort trades by timestamp
    const sortedTrades = [...trades].sort((a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // 1. Post-Exit → Entry Transitions (revenge trading, next-trade behavior)
    const postExitToEntryTransitions: Record<string, {
      count: number;
      avgPnL: number;
      totalPnL: number;
      wins: number;
    }> = {};

    for (let i = 0; i < sortedTrades.length - 1; i++) {
      const currentTrade = sortedTrades[i];
      const nextTrade = sortedTrades[i + 1];

      const postExitEmotion = getEmotionFieldFromTrade(currentTrade, 'postExit');
      const nextEntryEmotion = getEmotionFieldFromTrade(nextTrade, 'entry');

      if (postExitEmotion && nextEntryEmotion) {
        const transitionKey = `${postExitEmotion} → ${nextEntryEmotion}`;
        const pnl = calculatePnL(nextTrade) || 0;

        if (!postExitToEntryTransitions[transitionKey]) {
          postExitToEntryTransitions[transitionKey] = {
            count: 0,
            avgPnL: 0,
            totalPnL: 0,
            wins: 0,
          };
        }

        postExitToEntryTransitions[transitionKey].count++;
        postExitToEntryTransitions[transitionKey].totalPnL += pnl;
        if (pnl > 0) postExitToEntryTransitions[transitionKey].wins++;
      }
    }

    // Calculate averages
    Object.values(postExitToEntryTransitions).forEach(data => {
      data.avgPnL = data.count > 0 ? data.totalPnL / data.count : 0;
    });

    // 2. InTrade → Exit Transitions (management to exit behavior)
    const inTradeToExitTransitions: Record<string, {
      count: number;
      avgPnL: number;
      totalPnL: number;
      wins: number;
    }> = {};

    sortedTrades.forEach(trade => {
      const inTradeEmotion = getEmotionFieldFromTrade(trade, 'inTrade');
      const exitEmotion = getEmotionFieldFromTrade(trade, 'exit');

      if (inTradeEmotion && exitEmotion) {
        const transitionKey = `${inTradeEmotion} → ${exitEmotion}`;
        const pnl = calculatePnL(trade) || 0;

        if (!inTradeToExitTransitions[transitionKey]) {
          inTradeToExitTransitions[transitionKey] = {
            count: 0,
            avgPnL: 0,
            totalPnL: 0,
            wins: 0,
          };
        }

        inTradeToExitTransitions[transitionKey].count++;
        inTradeToExitTransitions[transitionKey].totalPnL += pnl;
        if (pnl > 0) inTradeToExitTransitions[transitionKey].wins++;
      }
    });

    Object.values(inTradeToExitTransitions).forEach(data => {
      data.avgPnL = data.count > 0 ? data.totalPnL / data.count : 0;
    });

    // 3. Exit → Post-Exit Transitions (exit to reflection behavior)
    const exitToPostExitTransitions: Record<string, {
      count: number;
      avgPnL: number;
      totalPnL: number;
      wins: number;
    }> = {};

    sortedTrades.forEach(trade => {
      const exitEmotion = getEmotionFieldFromTrade(trade, 'exit');
      const postExitEmotion = getEmotionFieldFromTrade(trade, 'postExit');

      if (exitEmotion && postExitEmotion) {
        const transitionKey = `${exitEmotion} → ${postExitEmotion}`;
        const pnl = calculatePnL(trade) || 0;

        if (!exitToPostExitTransitions[transitionKey]) {
          exitToPostExitTransitions[transitionKey] = {
            count: 0,
            avgPnL: 0,
            totalPnL: 0,
            wins: 0,
          };
        }

        exitToPostExitTransitions[transitionKey].count++;
        exitToPostExitTransitions[transitionKey].totalPnL += pnl;
        if (pnl > 0) exitToPostExitTransitions[transitionKey].wins++;
      }
    });

    Object.values(exitToPostExitTransitions).forEach(data => {
      data.avgPnL = data.count > 0 ? data.totalPnL / data.count : 0;
    });

    // Convert to arrays and sort
    const postExitToEntryArray = Object.entries(postExitToEntryTransitions)
      .map(([transition, data]) => ({ transition, ...data, winRate: data.count > 0 ? (data.wins / data.count) * 100 : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const inTradeToExitArray = Object.entries(inTradeToExitTransitions)
      .map(([transition, data]) => ({ transition, ...data, winRate: data.count > 0 ? (data.wins / data.count) * 100 : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const exitToPostExitArray = Object.entries(exitToPostExitTransitions)
      .map(([transition, data]) => ({ transition, ...data, winRate: data.count > 0 ? (data.wins / data.count) * 100 : 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Identify behavioral patterns
    const mostCommonRevengePath = postExitToEntryArray.length > 0 ? postExitToEntryArray[0] : null;
    const worstTransition = postExitToEntryArray.length > 0
      ? postExitToEntryArray.reduce((worst, curr) => curr.avgPnL < worst.avgPnL ? curr : worst)
      : null;
    const bestTransition = postExitToEntryArray.length > 0
      ? postExitToEntryArray.reduce((best, curr) => curr.avgPnL > best.avgPnL ? curr : best)
      : null;

    return {
      postExitToEntryArray,
      inTradeToExitArray,
      exitToPostExitArray,
      mostCommonRevengePath,
      worstTransition,
      bestTransition,
    };
  }, [trades]);

  const {
    postExitToEntryArray,
    inTradeToExitArray,
    exitToPostExitArray,
    mostCommonRevengePath,
    worstTransition,
    bestTransition,
  } = transitionsData;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        {mostCommonRevengePath && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Most Common Next-Trade Path
              </div>
              <div className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {mostCommonRevengePath.transition}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                {mostCommonRevengePath.count} occurrences
              </div>
            </CardContent>
          </Card>
        )}

        {worstTransition && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Worst Transition Pattern
              </div>
              <div className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {worstTransition.transition}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                Avg P&L: {formatIndianCurrency(worstTransition.avgPnL)}
              </div>
            </CardContent>
          </Card>
        )}

        {bestTransition && (
          <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
            <CardContent className="pt-4 pb-4">
              <div className={`text-xs font-medium mb-1 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Best Transition Pattern
              </div>
              <div className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                {bestTransition.transition}
              </div>
              <div className={`text-xs mt-1 ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                Avg P&L: {formatIndianCurrency(bestTransition.avgPnL)}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Post-Exit → Entry Transitions */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Post-Exit → Next Entry Transitions
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              How emotional carryover affects next trade entry (revenge trading patterns)
            </p>
          </div>

          {postExitToEntryArray.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
                    <th className={`text-left py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Transition
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Count
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Avg P&L
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Win Rate
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {postExitToEntryArray.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'}`}
                    >
                      <td className={`py-2 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.transition}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.count}
                      </td>
                      <td className={`py-2 px-3 text-right font-medium ${
                        item.avgPnL >= 0
                          ? isDark ? 'text-green-400' : 'text-green-600'
                          : isDark ? 'text-red-400' : 'text-red-600'
                      }`}>
                        {formatIndianCurrency(item.avgPnL)}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={`py-8 text-center text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              No post-exit to entry transition data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* InTrade → Exit Transitions */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              In-Trade → Exit Transitions
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              How in-trade psychology affects exit decisions
            </p>
          </div>

          {inTradeToExitArray.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
                    <th className={`text-left py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Transition
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Count
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Avg P&L
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Win Rate
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inTradeToExitArray.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'}`}
                    >
                      <td className={`py-2 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.transition}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.count}
                      </td>
                      <td className={`py-2 px-3 text-right font-medium ${
                        item.avgPnL >= 0
                          ? isDark ? 'text-green-400' : 'text-green-600'
                          : isDark ? 'text-red-400' : 'text-red-600'
                      }`}>
                        {formatIndianCurrency(item.avgPnL)}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={`py-8 text-center text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              No in-trade to exit transition data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Exit → Post-Exit Transitions */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Exit → Post-Exit Transitions
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              How exit experience shapes emotional reflection
            </p>
          </div>

          {exitToPostExitArray.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
                    <th className={`text-left py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Transition
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Count
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Avg P&L
                    </th>
                    <th className={`text-right py-2 px-3 font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Win Rate
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {exitToPostExitArray.map((item, idx) => (
                    <tr
                      key={idx}
                      className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'}`}
                    >
                      <td className={`py-2 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                        {item.transition}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.count}
                      </td>
                      <td className={`py-2 px-3 text-right font-medium ${
                        item.avgPnL >= 0
                          ? isDark ? 'text-green-400' : 'text-green-600'
                          : isDark ? 'text-red-400' : 'text-red-600'
                      }`}>
                        {formatIndianCurrency(item.avgPnL)}
                      </td>
                      <td className={`py-2 px-3 text-right ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        {item.winRate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={`py-8 text-center text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
              No exit to post-exit transition data available
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
