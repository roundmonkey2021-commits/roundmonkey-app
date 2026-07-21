import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL } from '../../utils/tradeCalculations';
import { normalizeSetupName } from './useSetupData';

interface SetupPsychologyMatrixProps {
  trades: Trade[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

export function SetupPsychologyMatrix({ trades, isDark, formatIndianCurrency }: SetupPsychologyMatrixProps) {
  const matrixData = useMemo(() => {
    // Get top 5 setups
    const setupCounts = new Map<string, number>();
    trades.forEach(t => {
      const setup = normalizeSetupName(t.setup);
      setupCounts.set(setup, (setupCounts.get(setup) || 0) + 1);
    });

    const topSetups = Array.from(setupCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([setup]) => setup);

    // Analyze emotions for each setup
    const result: any[] = [];

    topSetups.forEach(setup => {
      const setupTrades = trades.filter(t => normalizeSetupName(t.setup) === setup && calculatePnL(t) !== undefined);

      if (setupTrades.length === 0) return;

      // Entry emotions
      const entryEmotionPnL = new Map<string, number[]>();
      setupTrades.forEach(t => {
        if (t.entryEmotions) {
          if (!entryEmotionPnL.has(t.entryEmotions)) {
            entryEmotionPnL.set(t.entryEmotions, []);
          }
          entryEmotionPnL.get(t.entryEmotions)!.push(calculatePnL(t)!);
        }
      });

      let bestEntry = 'N/A';
      let bestEntryAvg = -Infinity;
      let worstEntry = 'N/A';
      let worstEntryAvg = Infinity;

      entryEmotionPnL.forEach((pnls, emotion) => {
        const avg = pnls.reduce((sum, p) => sum + p, 0) / pnls.length;
        if (avg > bestEntryAvg) {
          bestEntryAvg = avg;
          bestEntry = emotion;
        }
        if (avg < worstEntryAvg) {
          worstEntryAvg = avg;
          worstEntry = emotion;
        }
      });

      // Exit emotions
      const exitEmotionPnL = new Map<string, number[]>();
      setupTrades.forEach(t => {
        if (t.exitEmotions) {
          if (!exitEmotionPnL.has(t.exitEmotions)) {
            exitEmotionPnL.set(t.exitEmotions, []);
          }
          exitEmotionPnL.get(t.exitEmotions)!.push(calculatePnL(t)!);
        }
      });

      let bestExit = 'N/A';
      let bestExitAvg = -Infinity;
      let worstExit = 'N/A';
      let worstExitAvg = Infinity;

      exitEmotionPnL.forEach((pnls, emotion) => {
        const avg = pnls.reduce((sum, p) => sum + p, 0) / pnls.length;
        if (avg > bestExitAvg) {
          bestExitAvg = avg;
          bestExit = emotion;
        }
        if (avg < worstExitAvg) {
          worstExitAvg = avg;
          worstExit = emotion;
        }
      });

      result.push({
        setup,
        bestEntry,
        bestEntryAvg,
        worstEntry,
        worstEntryAvg,
        bestExit,
        bestExitAvg,
        worstExit,
        worstExitAvg
      });
    });

    return result;
  }, [trades]);

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader>
        <CardTitle className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Setup vs Psychology Matrix
        </CardTitle>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
          Best and worst emotional states for each setup
        </p>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Setup
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Best Entry Emotion
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg P&L
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Worst Entry Emotion
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg P&L
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Best Exit Emotion
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg P&L
                </th>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Worst Exit Emotion
                </th>
                <th className={`text-right py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Avg P&L
                </th>
              </tr>
            </thead>
            <tbody>
              {matrixData.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No psychology data available
                  </td>
                </tr>
              ) : (
                matrixData.map((row, idx) => (
                  <tr
                    key={row.setup}
                    className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                      idx % 2 === 0
                        ? isDark
                          ? 'bg-zinc-900'
                          : 'bg-white'
                        : isDark
                        ? 'bg-zinc-900/50'
                        : 'bg-neutral-50/50'
                    }`}
                  >
                    <td className={`py-3 px-3 text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                      {row.setup}
                    </td>
                    <td className={`py-3 px-3 text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {row.bestEntry}
                    </td>
                    <td className={`py-3 px-3 text-sm text-right font-medium ${row.bestEntryAvg >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.bestEntryAvg !== -Infinity ? `₹${formatIndianCurrency(row.bestEntryAvg)}` : '-'}
                    </td>
                    <td className={`py-3 px-3 text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {row.worstEntry}
                    </td>
                    <td className={`py-3 px-3 text-sm text-right font-medium ${row.worstEntryAvg >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.worstEntryAvg !== Infinity ? `₹${formatIndianCurrency(row.worstEntryAvg)}` : '-'}
                    </td>
                    <td className={`py-3 px-3 text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {row.bestExit}
                    </td>
                    <td className={`py-3 px-3 text-sm text-right font-medium ${row.bestExitAvg >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.bestExitAvg !== -Infinity ? `₹${formatIndianCurrency(row.bestExitAvg)}` : '-'}
                    </td>
                    <td className={`py-3 px-3 text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {row.worstExit}
                    </td>
                    <td className={`py-3 px-3 text-sm text-right font-medium ${row.worstExitAvg >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {row.worstExitAvg !== Infinity ? `₹${formatIndianCurrency(row.worstExitAvg)}` : '-'}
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
