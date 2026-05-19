import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL } from '../../utils/tradeCalculations';
import { normalizeSetupName } from './useSetupData';
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react';

interface SetupDisciplineAuditProps {
  trades: Trade[];
  isDark: boolean;
}

export function SetupDisciplineAudit({ trades, isDark }: SetupDisciplineAuditProps) {
  const disciplineData = useMemo(() => {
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

    // Analyze discipline for each setup
    const result: any[] = [];

    topSetups.forEach(setup => {
      const setupTrades = trades.filter(t => normalizeSetupName(t.setup) === setup && calculatePnL(t) !== undefined);

      if (setupTrades.length === 0) return;

      // Separate winning and losing trades
      const winners = setupTrades.filter(t => calculatePnL(t)! > 0);
      const losers = setupTrades.filter(t => calculatePnL(t)! < 0);

      // Calculate discipline metrics for winners
      const winnersPlanned = winners.filter(t => t.isPlanned).length;
      const winnersEarlyExit = winners.filter(t => t.earlyExit).length;
      const winnersSLModified = winners.filter(t => t.slModified).length;

      // Calculate discipline metrics for losers
      const losersPlanned = losers.filter(t => t.isPlanned).length;
      const losersEarlyExit = losers.filter(t => t.earlyExit).length;
      const losersSLModified = losers.filter(t => t.slModified).length;

      // Diagnosis: Is it a setup issue or execution issue?
      const avgWinnerPnL = winners.length > 0
        ? winners.reduce((sum, t) => sum + calculatePnL(t)!, 0) / winners.length
        : 0;
      const avgLoserPnL = losers.length > 0
        ? losers.reduce((sum, t) => sum + calculatePnL(t)!, 0) / losers.length
        : 0;

      const winRate = (winners.length / setupTrades.length) * 100;
      const plannedWinRate = setupTrades.filter(t => t.isPlanned).length > 0
        ? (winners.filter(t => t.isPlanned).length / setupTrades.filter(t => t.isPlanned).length) * 100
        : 0;
      const unplannedWinRate = setupTrades.filter(t => !t.isPlanned).length > 0
        ? (winners.filter(t => !t.isPlanned).length / setupTrades.filter(t => !t.isPlanned).length) * 100
        : 0;

      // Diagnosis
      let diagnosis = 'Good Setup & Execution';
      if (winRate < 40) {
        diagnosis = 'Setup Issue';
      } else if (losers.length > 0 && (losersEarlyExit / losers.length) > 0.5) {
        diagnosis = 'Execution Issue (Early Exits)';
      } else if (losers.length > 0 && (losersSLModified / losers.length) > 0.5) {
        diagnosis = 'Execution Issue (SL Moved)';
      } else if (unplannedWinRate > 0 && plannedWinRate > unplannedWinRate + 15) {
        diagnosis = 'Better When Planned';
      }

      result.push({
        setup,
        totalTrades: setupTrades.length,
        winners: winners.length,
        losers: losers.length,
        winnersPlannedRate: winners.length > 0 ? (winnersPlanned / winners.length) * 100 : 0,
        winnersEarlyExitRate: winners.length > 0 ? (winnersEarlyExit / winners.length) * 100 : 0,
        winnersSLModifiedRate: winners.length > 0 ? (winnersSLModified / winners.length) * 100 : 0,
        losersPlannedRate: losers.length > 0 ? (losersPlanned / losers.length) * 100 : 0,
        losersEarlyExitRate: losers.length > 0 ? (losersEarlyExit / losers.length) * 100 : 0,
        losersSLModifiedRate: losers.length > 0 ? (losersSLModified / losers.length) * 100 : 0,
        diagnosis
      });
    });

    return result;
  }, [trades]);

  const getDiagnosisColor = (diagnosis: string) => {
    if (diagnosis.includes('Good')) return 'text-green-600';
    if (diagnosis.includes('Setup Issue')) return 'text-red-600';
    if (diagnosis.includes('Execution')) return 'text-orange-600';
    if (diagnosis.includes('Better')) return 'text-blue-600';
    return isDark ? 'text-zinc-400' : 'text-neutral-600';
  };

  const getDiagnosisIcon = (diagnosis: string) => {
    if (diagnosis.includes('Good')) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (diagnosis.includes('Setup Issue')) return <XCircle className="w-4 h-4 text-red-600" />;
    return <AlertTriangle className="w-4 h-4 text-orange-600" />;
  };

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader>
        <CardTitle className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Setup Discipline Audit
        </CardTitle>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
          Diagnose whether losses are setup failures or execution failures
        </p>
      </CardHeader>

      <CardContent>
        <div className="space-y-6">
          {disciplineData.length === 0 ? (
            <div className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}>
              No discipline data available
            </div>
          ) : (
            disciplineData.map(data => (
              <div
                key={data.setup}
                className={`rounded-lg border p-4 ${isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-neutral-200 bg-neutral-50/50'}`}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className={`text-base font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                      {data.setup}
                    </h3>
                    <p className={`text-xs ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                      {data.totalTrades} trades ({data.winners}W / {data.losers}L)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {getDiagnosisIcon(data.diagnosis)}
                    <span className={`text-sm font-semibold ${getDiagnosisColor(data.diagnosis)}`}>
                      {data.diagnosis}
                    </span>
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-4">
                  {/* Winners */}
                  <div className={`p-3 rounded-md ${isDark ? 'bg-green-900/10 border border-green-900/20' : 'bg-green-50 border border-green-200'}`}>
                    <div className={`text-xs font-medium mb-2 ${isDark ? 'text-green-400' : 'text-green-700'}`}>
                      Winners ({data.winners})
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>Planned:</span>
                        <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                          {data.winnersPlannedRate.toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>Early Exit:</span>
                        <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                          {data.winnersEarlyExitRate.toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>SL Modified:</span>
                        <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                          {data.winnersSLModifiedRate.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Losers */}
                  <div className={`p-3 rounded-md ${isDark ? 'bg-red-900/10 border border-red-900/20' : 'bg-red-50 border border-red-200'}`}>
                    <div className={`text-xs font-medium mb-2 ${isDark ? 'text-red-400' : 'text-red-700'}`}>
                      Losers ({data.losers})
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>Planned:</span>
                        <span className={`font-semibold ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                          {data.losersPlannedRate.toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>Early Exit:</span>
                        <span className={`font-semibold ${data.losersEarlyExitRate > 50 ? 'text-orange-600' : (isDark ? 'text-zinc-200' : 'text-neutral-900')}`}>
                          {data.losersEarlyExitRate.toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className={isDark ? 'text-zinc-400' : 'text-neutral-600'}>SL Modified:</span>
                        <span className={`font-semibold ${data.losersSLModifiedRate > 50 ? 'text-orange-600' : (isDark ? 'text-zinc-200' : 'text-neutral-900')}`}>
                          {data.losersSLModifiedRate.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
