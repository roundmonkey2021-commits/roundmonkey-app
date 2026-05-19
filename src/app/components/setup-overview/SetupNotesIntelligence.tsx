import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL } from '../../utils/tradeCalculations';
import { normalizeSetupName } from './useSetupData';

interface SetupNotesIntelligenceProps {
  trades: Trade[];
  isDark: boolean;
}

export function SetupNotesIntelligence({ trades, isDark }: SetupNotesIntelligenceProps) {
  const notesData = useMemo(() => {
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

    // Extract common phrases from notes
    const result: any[] = [];

    topSetups.forEach(setup => {
      const setupTrades = trades.filter(t => normalizeSetupName(t.setup) === setup && calculatePnL(t) !== undefined);

      // Collect all notes
      const allNotes = setupTrades
        .map(t => t.notes?.toLowerCase() || '')
        .filter(n => n.length > 0);

      if (allNotes.length === 0) {
        result.push({ setup, patterns: [] });
        return;
      }

      // Common patterns to look for
      const patterns = [
        { phrase: 'entered late', label: 'Entered Late' },
        { phrase: 'entered early', label: 'Entered Early' },
        { phrase: 'exited early', label: 'Exited Early' },
        { phrase: 'exited late', label: 'Exited Late' },
        { phrase: 'hesitated', label: 'Hesitated' },
        { phrase: 'clean', label: 'Clean Setup' },
        { phrase: 'perfect', label: 'Perfect Execution' },
        { phrase: 'rushed', label: 'Rushed' },
        { phrase: 'patient', label: 'Patient' },
        { phrase: 'fomo', label: 'FOMO' },
        { phrase: 'revenge', label: 'Revenge Trade' },
        { phrase: 'mistake', label: 'Mistake' },
        { phrase: 'good', label: 'Good Trade' },
        { phrase: 'bad', label: 'Bad Trade' }
      ];

      const foundPatterns = patterns
        .map(p => {
          const count = allNotes.filter(note => note.includes(p.phrase)).length;
          const percentage = (count / allNotes.length) * 100;
          return { ...p, count, percentage };
        })
        .filter(p => p.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6); // Top 6 patterns

      result.push({ setup, patterns: foundPatterns });
    });

    return result.filter(r => r.patterns.length > 0);
  }, [trades]);

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader>
        <CardTitle className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Setup Notes Intelligence
        </CardTitle>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
          Recurring patterns and comments from your trade notes
        </p>
      </CardHeader>

      <CardContent>
        <div className="space-y-6">
          {notesData.length === 0 ? (
            <div className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}>
              No notes data available
            </div>
          ) : (
            notesData.map(data => (
              <div key={data.setup}>
                <h3 className={`text-sm font-bold mb-3 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                  {data.setup}
                </h3>

                <div className="flex flex-wrap gap-2">
                  {data.patterns.map((pattern: any) => (
                    <div
                      key={pattern.phrase}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ${
                        isDark
                          ? 'bg-zinc-800 border border-zinc-700 text-zinc-300'
                          : 'bg-neutral-100 border border-neutral-200 text-neutral-700'
                      }`}
                    >
                      <span>{pattern.label}</span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                        isDark ? 'bg-zinc-700 text-zinc-400' : 'bg-neutral-200 text-neutral-600'
                      }`}>
                        {pattern.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
