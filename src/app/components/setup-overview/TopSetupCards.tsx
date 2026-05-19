import { SetupMetrics } from './useSetupData';
import { TrendingUp, TrendingDown, Award, AlertCircle } from 'lucide-react';

interface TopSetupCardsProps {
  metrics: SetupMetrics[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

export function TopSetupCards({ metrics, isDark, formatIndianCurrency }: TopSetupCardsProps) {
  // Get top 4 setups by expectancy (best edge)
  const topSetups = [...metrics]
    .filter(m => m.trades >= 5) // Minimum sample size
    .sort((a, b) => b.expectancy - a.expectancy)
    .slice(0, 4);

  const getConfidenceBadge = (trades: number) => {
    if (trades >= 50) return { label: 'High', color: 'text-green-600 bg-green-100' };
    if (trades >= 20) return { label: 'Medium', color: 'text-yellow-600 bg-yellow-100' };
    return { label: 'Low', color: 'text-orange-600 bg-orange-100' };
  };

  const getRecentFormColor = (winRate: number) => {
    if (winRate >= 70) return 'text-green-600';
    if (winRate >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div>
      <div className="mb-4">
        <h2 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Top Performing Setups
        </h2>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mt-1`}>
          Ranked by expectancy (min. 5 trades)
        </p>
      </div>

      {topSetups.length === 0 ? (
        <div className={`text-center py-12 rounded-xl border ${isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-500' : 'bg-white border-neutral-200 text-neutral-500'}`}>
          <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Not enough trade data (minimum 5 trades per setup required)</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {topSetups.map((setup, idx) => {
            const confidence = getConfidenceBadge(setup.trades);

            return (
              <div
                key={setup.setup}
                className={`rounded-xl p-5 border ${
                  isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'
                } shadow-sm hover:shadow-md transition-shadow relative overflow-hidden`}
              >
                {/* Rank Badge */}
                <div className="absolute top-3 right-3">
                  <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${
                    idx === 0
                      ? 'bg-yellow-100 text-yellow-700'
                      : idx === 1
                      ? 'bg-neutral-200 text-neutral-700'
                      : idx === 2
                      ? 'bg-orange-100 text-orange-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}>
                    {idx === 0 && <Award className="w-3 h-3" />}
                    #{idx + 1}
                  </div>
                </div>

                {/* Setup Name */}
                <h3 className={`text-lg font-bold mb-4 pr-12 ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                  {setup.setup}
                </h3>

                {/* Key Metrics */}
                <div className="space-y-3">
                  {/* Trades */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Trades
                    </span>
                    <span className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                      {setup.trades}
                    </span>
                  </div>

                  {/* Win Rate */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Win Rate
                    </span>
                    <span className={`text-sm font-semibold ${setup.winRate >= 50 ? 'text-green-600' : 'text-orange-600'}`}>
                      {setup.winRate.toFixed(1)}%
                    </span>
                  </div>

                  {/* Avg P&L */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Avg P&L
                    </span>
                    <span className={`text-sm font-semibold ${setup.avgPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {setup.avgPnL >= 0 ? '+' : ''}₹{formatIndianCurrency(setup.avgPnL)}
                    </span>
                  </div>

                  {/* Best Weekday */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Best Day
                    </span>
                    <span className={`text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-800'}`}>
                      {setup.bestWeekday}
                    </span>
                  </div>

                  {/* Best Time Block */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Best Time
                    </span>
                    <span className={`text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-800'}`}>
                      {setup.bestTimeBlock}
                    </span>
                  </div>

                  {/* Recent Form */}
                  <div className="flex items-center justify-between pt-2 border-t border-dashed" style={{ borderColor: isDark ? '#3f3f46' : '#e5e5e7' }}>
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Recent Form (L10)
                    </span>
                    <div className="flex items-center gap-1">
                      <span className={`text-sm font-semibold ${getRecentFormColor(setup.recentFormWinRate)}`}>
                        {setup.recentFormWinRate.toFixed(0)}%
                      </span>
                      {setup.recentFormWinRate >= setup.winRate ? (
                        <TrendingUp className="w-3 h-3 text-green-600" />
                      ) : (
                        <TrendingDown className="w-3 h-3 text-red-600" />
                      )}
                    </div>
                  </div>

                  {/* Confidence Badge */}
                  <div className="pt-3">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                      isDark
                        ? confidence.color.replace('bg-', 'bg-opacity-20 bg-').replace('text-', 'text-')
                        : confidence.color
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${confidence.color.split(' ')[0].replace('text-', 'bg-')}`} />
                      {confidence.label} Confidence
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
