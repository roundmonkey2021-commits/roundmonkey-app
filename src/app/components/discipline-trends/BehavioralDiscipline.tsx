import { Card, CardContent } from "../ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell } from "recharts";
import { Trade } from "../../hooks/useTrades";
import { useDisciplineTrendData, hasCompletePlan } from "./useDisciplineTrendData";
import { calculatePnL } from "../../utils/tradeCalculations";

interface BehavioralDisciplineProps {
  trades: Trade[];
  granularity: 'daily' | 'weekly' | 'monthly';
  range: string;
  selectedPhases: string[];
  isDark: boolean;
  maxTradesPerDay: number;
  maxDailyLoss: number;
}

export function BehavioralDiscipline({ trades, granularity, range, selectedPhases, isDark, maxTradesPerDay, maxDailyLoss }: BehavioralDisciplineProps) {
  // Get grouped trade data
  const groupedData = useDisciplineTrendData(trades, granularity, range, selectedPhases);

  // Calculate behavioral metrics
  const overtradingData = groupedData.map(group => {
    const { trades: periodTrades } = group;

    if (periodTrades.length === 0) {
      return { date: group.date, tradesPerDay: null };
    }

    // Trades per day - average for the period (ALL trades - planned and unplanned)
    const dailyTradeCount: { [key: string]: number } = {};
    periodTrades.forEach(trade => {
      const date = new Date(trade.timestamp).toISOString().split('T')[0];
      dailyTradeCount[date] = (dailyTradeCount[date] || 0) + 1;
    });

    const tradingDays = Object.keys(dailyTradeCount).length;
    const avgTradesPerDay = periodTrades.length / tradingDays;

    return {
      date: group.date,
      tradesPerDay: Number(avgTradesPerDay.toFixed(1)),
    };
  });

  // Calculate Daily Loss Discipline data differently for daily vs weekly/monthly
  let dailyLossData: any[] = [];

  if (granularity === 'daily') {
    // DAILY VIEW: Show ALL trading days with actual loss values and breach severity
    const plannedTrades = trades.filter(t =>
      hasCompletePlan(t) &&
      (selectedPhases.length === 0 || selectedPhases.includes(t.phaseId))
    );

    // Calculate daily PnL for planned trades
    const dailyPnL: { [key: string]: { loss: number; tradeCount: number } } = {};
    plannedTrades.forEach(trade => {
      const date = new Date(trade.timestamp).toISOString().split('T')[0];
      const pnl = calculatePnL(trade);
      if (pnl !== undefined && pnl !== null) {
        if (!dailyPnL[date]) {
          dailyPnL[date] = { loss: 0, tradeCount: 0 };
        }
        dailyPnL[date].loss += pnl;
        dailyPnL[date].tradeCount += 1;
      }
    });

    // Get all dates and apply range filter
    const allDates = Object.keys(dailyPnL).sort();
    let filteredDates = allDates;

    // Apply range filter based on the 'range' parameter
    if (range !== 'All Time') {
      const rangeNumber = parseInt(range.replace(/[^0-9]/g, ''));
      if (!isNaN(rangeNumber)) {
        filteredDates = allDates.slice(-rangeNumber);
      }
    }

    // Create datapoint for EVERY trading day
    filteredDates.forEach(date => {
      const data = dailyPnL[date];
      const dailyLossAmount = data.loss < 0 ? Math.abs(data.loss) : 0;
      const dailyPnLValue = data.loss;
      const isBreach = data.loss < 0 && Math.abs(data.loss) > maxDailyLoss;

      // Calculate breach severity as a normalized value
      // For visualization: 0-1 scale where 1 = max allowed loss
      // Breaches go beyond 1 (e.g., 1.5 = 150% of max loss)
      let breachSeverity = 0;
      if (dailyLossAmount > 0) {
        breachSeverity = dailyLossAmount / maxDailyLoss;
      }

      dailyLossData.push({
        date,
        breachSeverity: Number(breachSeverity.toFixed(2)),
        dailyLoss: dailyLossAmount,
        dailyPnL: dailyPnLValue,
        maxLoss: maxDailyLoss,
        tradeCount: data.tradeCount,
        isBreach,
      });
    });

    // Already sorted by date from filteredDates

  } else {
    // WEEKLY/MONTHLY VIEW: Show breach percentage
    dailyLossData = groupedData.map(group => {
      const { trades: periodTrades } = group;
      const plannedTrades = periodTrades.filter(t => hasCompletePlan(t));

      if (plannedTrades.length === 0) {
        return { date: group.date, breachPercent: null };
      }

      const dailyPnL: { [key: string]: number } = {};
      plannedTrades.forEach(trade => {
        const date = new Date(trade.timestamp).toISOString().split('T')[0];
        const pnl = calculatePnL(trade);
        if (pnl !== undefined && pnl !== null) {
          dailyPnL[date] = (dailyPnL[date] || 0) + pnl;
        }
      });

      const daysBreachingMaxLoss = Object.values(dailyPnL).filter(pnl =>
        pnl < 0 && Math.abs(pnl) > maxDailyLoss
      ).length;

      const totalDaysWithTrades = Object.keys(dailyPnL).length;
      const breachPercent = totalDaysWithTrades > 0
        ? Number(((daysBreachingMaxLoss / totalDaysWithTrades) * 100).toFixed(1))
        : null;

      return {
        date: group.date,
        breachPercent,
      };
    });
  }

  const maxTradesThreshold = maxTradesPerDay;

  // Custom tooltip for Daily Loss discipline
  const DailyLossTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0].payload;

    if (granularity === 'daily') {
      const statusColor = data.isBreach
        ? (isDark ? 'text-red-400' : 'text-red-600')
        : data.dailyPnL >= 0
          ? (isDark ? 'text-emerald-400' : 'text-emerald-600')
          : (isDark ? 'text-orange-400' : 'text-orange-600');

      const statusText = data.isBreach
        ? 'Breach'
        : data.dailyPnL >= 0
          ? 'Profit Day'
          : 'Loss Within Limit';

      return (
        <div
          className={`p-3 rounded-md shadow-lg border ${
            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-200'
          }`}
          style={{ minWidth: '200px' }}
        >
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
            {new Date(data.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
          </p>
          <p className={`text-sm font-medium mb-2 ${statusColor}`}>
            Status: {statusText}
          </p>

          <div className="space-y-1">
            <div className="flex justify-between gap-4">
              <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Daily P&L:
              </span>
              <span className={`text-xs font-medium ${data.dailyPnL >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                {data.dailyPnL >= 0 ? '+' : ''}₹{data.dailyPnL.toFixed(0)}
              </span>
            </div>

            {data.dailyLoss > 0 && (
              <>
                <div className="flex justify-between gap-4">
                  <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Loss Amount:
                  </span>
                  <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                    ₹{data.dailyLoss.toFixed(0)}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                    Max Allowed:
                  </span>
                  <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                    ₹{data.maxLoss.toFixed(0)}
                  </span>
                </div>

                {data.isBreach && (
                  <div className="flex justify-between gap-4">
                    <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      Breach Severity:
                    </span>
                    <span className={`text-xs font-medium ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                      {((data.breachSeverity - 1) * 100).toFixed(0)}% over
                    </span>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-between gap-4 pt-1 mt-1 border-t border-zinc-700/50">
              <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Trades:
              </span>
              <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                {data.tradeCount}
              </span>
            </div>
          </div>
        </div>
      );
    } else if (granularity !== 'daily') {
      return (
        <div
          className={`p-3 rounded-md shadow-lg border ${
            isDark ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-neutral-200'
          }`}
        >
          <p className={`text-xs font-semibold mb-2 ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
            {data.date}
          </p>
          <p className={`text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-800'}`}>
            Breach Days: {data.breachPercent}%
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className={`text-xl font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Behavioural Discipline
        </h2>
        <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
          Monitor trading frequency and loss management discipline
        </p>
      </div>

      <div className="grid grid-cols-2 gap-6">
      {/* Overtrading Trend */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : ''}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Overtrading Trend
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              Average trades per day
            </p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overtradingData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                  stroke={isDark ? '#52525b' : '#d1d5db'}
                />
                <YAxis
                  domain={[0, 6]}
                  tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                  stroke={isDark ? '#52525b' : '#d1d5db'}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#27272a' : '#fff',
                    border: `1px solid ${isDark ? '#3f3f46' : '#e5e7eb'}`,
                    borderRadius: '6px',
                    fontSize: '12px'
                  }}
                />
                <ReferenceLine
                  y={maxTradesThreshold}
                  stroke="#DC2626"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  label={{
                    value: `Max (${maxTradesThreshold})`,
                    position: 'right',
                    fill: '#DC2626',
                    fontSize: 11
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="tradesPerDay"
                  stroke="#F97316"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#F97316' }}
                  name="Trades per Day"
                  connectNulls={true}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Daily Loss Discipline */}
      <Card className={isDark ? 'bg-zinc-900 border-zinc-800' : ''}>
        <CardContent className="pt-6">
          <div className="mb-4">
            <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
              Daily Loss Discipline
            </h3>
            <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
              {granularity === 'daily' ? 'Daily loss severity (1.0 = max limit)' : '% days with loss breach'}
            </p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {granularity === 'daily' ? (
                <BarChart data={dailyLossData} barCategoryGap="15%">
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val) => new Date(val).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    domain={[0, 'auto']}
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                    tickFormatter={(val) => val.toFixed(1)}
                    label={{
                      value: 'Severity',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }
                    }}
                  />
                  <Tooltip content={<DailyLossTooltip />} />
                  <ReferenceLine
                    y={1.0}
                    stroke={isDark ? '#F97316' : '#EA580C'}
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                    label={{
                      value: 'Max Loss',
                      position: 'right',
                      fill: isDark ? '#F97316' : '#EA580C',
                      fontSize: 10
                    }}
                  />
                  <Bar
                    dataKey="breachSeverity"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={12}
                  >
                    {dailyLossData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry.isBreach
                            ? '#DC2626'
                            : entry.breachSeverity > 0
                              ? (entry.breachSeverity >= 0.8 ? '#F97316' : '#10B981')
                              : '#10B981'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <LineChart data={dailyLossData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <Tooltip content={<DailyLossTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="breachPercent"
                    stroke="#DC2626"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#DC2626' }}
                    name="Breach %"
                    connectNulls={true}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
