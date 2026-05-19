import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader } from "../ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface EmotionTableData {
  emotion: string;
  trades: number;
  percentage: number;
  winRate: number;
  avgPoints: number;
  avgPointsWin: number;
  avgPointsLoss: number;
  avgWin: number;
  avgLoss: number;
  avgPnL: number;
  avgLotSize?: number;
  avgWinningLotSize?: number;
  avgLosingLotSize?: number;
  avgHoldTime?: number; // Entry, In-Trade only (in minutes)
  avgWinnerHoldTime?: number;
  avgLoserHoldTime?: number;
  avgReEntryTime?: number; // Exit, Post-Exit only (in minutes)
  avgReEntryAfterWin?: number;
  avgReEntryAfterLoss?: number;
}

interface EmotionPhaseTableProps {
  phase: string;
  data: EmotionTableData[];
  isDark: boolean;
  formatIndianCurrency: (num: number) => string;
}

export function EmotionPhaseTable({
  phase,
  data,
  isDark,
  formatIndianCurrency
}: EmotionPhaseTableProps) {
  const [sortColumn, setSortColumn] = useState<keyof EmotionTableData>('trades');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [showCharts, setShowCharts] = useState(false);
  const [chartMode, setChartMode] = useState<'frequency' | 'totalPnL' | 'avgPnL' | 'avgPoints' | 'winRate'>('avgPnL');

  // Progressive disclosure state
  const [expandedTrades, setExpandedTrades] = useState(false);
  const [expandedAvgPts, setExpandedAvgPts] = useState(false);
  const [expandedAvgPnL, setExpandedAvgPnL] = useState(false);
  const [expandedLotSize, setExpandedLotSize] = useState(false);
  const [expandedHoldTime, setExpandedHoldTime] = useState(false);
  const [expandedReEntry, setExpandedReEntry] = useState(false);

  // Format time duration in minutes to readable format
  const formatDuration = (minutes: number): string => {
    if (minutes < 1) return '<1m';
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const handleSort = (column: keyof EmotionTableData) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('desc');
    }
  };

  const sortedData = [...data].sort((a, b) => {
    const aValue = a[sortColumn];
    const bValue = b[sortColumn];
    
    if (typeof aValue === 'string' && typeof bValue === 'string') {
      return sortDirection === 'asc' 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }
    
    return sortDirection === 'asc'
      ? (aValue as number) - (bValue as number)
      : (bValue as number) - (aValue as number);
  });

  // Find extreme values for arrow indicators and bar chart scaling
  const maxPnL = Math.max(...data.map(d => d.avgPnL));
  const minPnL = Math.min(...data.map(d => d.avgPnL));
  const maxAbsPoints = Math.max(...data.map(d => Math.abs(d.avgPoints)));

  const getSortIcon = (column: keyof EmotionTableData) => {
    if (sortColumn !== column) return null;
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  // Get bar width percentage for points visualization
  const getBarWidth = (points: number) => {
    if (maxAbsPoints === 0) return 0;
    return (Math.abs(points) / maxAbsPoints) * 100;
  };

  // Calculate insight cards
  const mostFrequent = data.length > 0 ? data.reduce((max, curr) => curr.trades > max.trades ? curr : max) : null;
  const bestPerformer = data.length > 0 ? data.reduce((max, curr) => curr.avgPnL > max.avgPnL ? curr : max) : null;
  const worstPerformer = data.length > 0 ? data.reduce((min, curr) => curr.avgPnL < min.avgPnL ? curr : min) : null;
  const highestWinRate = data.length > 0 ? data.reduce((max, curr) => curr.winRate > max.winRate ? curr : max) : null;

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardHeader className="pb-3">
        {/* Phase Title */}
        <h3 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'} mb-4`}>
          {phase}
        </h3>

        {/* Compact Insight Cards */}
        {data.length > 0 && (
          <div className="grid grid-cols-4 gap-3 mb-4">
            {mostFrequent && (
              <div className={`p-3.5 rounded-lg ${isDark ? 'bg-zinc-800/60 border border-zinc-700/50' : 'bg-neutral-50 border border-neutral-200/50'} transition-all hover:border-opacity-100`}>
                <div className={`text-[9px] uppercase tracking-widest font-extrabold mb-1.5 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Most Frequent
                </div>
                <div className={`text-[15px] font-bold leading-tight mb-0.5 ${isDark ? 'text-zinc-50' : 'text-neutral-900'}`}>
                  {mostFrequent.emotion}
                </div>
                <div className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  {mostFrequent.trades} trades
                </div>
              </div>
            )}

            {bestPerformer && (
              <div className={`p-3.5 rounded-lg ${isDark ? 'bg-zinc-800/60 border border-zinc-700/50' : 'bg-neutral-50 border border-neutral-200/50'} transition-all hover:border-opacity-100`}>
                <div className={`text-[9px] uppercase tracking-widest font-extrabold mb-1.5 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Best Performer
                </div>
                <div className={`text-[15px] font-bold leading-tight mb-0.5 ${isDark ? 'text-zinc-50' : 'text-neutral-900'}`}>
                  {bestPerformer.emotion}
                </div>
                <div className={`text-xs font-bold ${isDark ? 'text-[#22c55e]' : 'text-[#16a34a]'}`}>
                  {formatIndianCurrency(bestPerformer.avgPnL)}
                </div>
              </div>
            )}

            {worstPerformer && (
              <div className={`p-3.5 rounded-lg ${isDark ? 'bg-zinc-800/60 border border-zinc-700/50' : 'bg-neutral-50 border border-neutral-200/50'} transition-all hover:border-opacity-100`}>
                <div className={`text-[9px] uppercase tracking-widest font-extrabold mb-1.5 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Worst Performer
                </div>
                <div className={`text-[15px] font-bold leading-tight mb-0.5 ${isDark ? 'text-zinc-50' : 'text-neutral-900'}`}>
                  {worstPerformer.emotion}
                </div>
                <div className={`text-xs font-bold ${isDark ? 'text-[#ef4444]' : 'text-[#dc2626]'}`}>
                  {formatIndianCurrency(worstPerformer.avgPnL)}
                </div>
              </div>
            )}

            {highestWinRate && (
              <div className={`p-3.5 rounded-lg ${isDark ? 'bg-zinc-800/60 border border-zinc-700/50' : 'bg-neutral-50 border border-neutral-200/50'} transition-all hover:border-opacity-100`}>
                <div className={`text-[9px] uppercase tracking-widest font-extrabold mb-1.5 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Highest Win Rate
                </div>
                <div className={`text-[15px] font-bold leading-tight mb-0.5 ${isDark ? 'text-zinc-50' : 'text-neutral-900'}`}>
                  {highestWinRate.emotion}
                </div>
                <div className={`text-xs font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                  {highestWinRate.winRate.toFixed(1)}%
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chart Expansion Control */}
        {data.length > 0 && (
          <div className="mb-3">
            <button
              onClick={() => setShowCharts(!showCharts)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                isDark
                  ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 border border-zinc-700'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
              }`}
            >
              {showCharts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showCharts ? 'Hide Charts' : 'View Charts'}
            </button>
          </div>
        )}

        {/* Expandable Charts */}
        {showCharts && data.length > 0 && (
          <div className={`mb-4 p-4 rounded-lg ${isDark ? 'bg-zinc-800/40 border border-zinc-700/50' : 'bg-neutral-50/50 border border-neutral-200/50'}`}>
            {/* Chart Mode Selector */}
            <div className="flex items-center justify-between mb-4">
              <div className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Emotional Analytics
              </div>
              <div className={`flex items-center gap-1 p-0.5 rounded-md ${isDark ? 'bg-zinc-900 border border-zinc-700' : 'bg-white border border-neutral-200'}`}>
                <button
                  onClick={() => setChartMode('avgPnL')}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    chartMode === 'avgPnL'
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Avg P&L
                </button>
                <button
                  onClick={() => setChartMode('totalPnL')}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    chartMode === 'totalPnL'
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Total P&L
                </button>
                <button
                  onClick={() => setChartMode('avgPoints')}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    chartMode === 'avgPoints'
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Avg Pts
                </button>
                <button
                  onClick={() => setChartMode('frequency')}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    chartMode === 'frequency'
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Frequency
                </button>
                <button
                  onClick={() => setChartMode('winRate')}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-colors ${
                    chartMode === 'winRate'
                      ? isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white'
                      : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  Win Rate
                </button>
              </div>
            </div>

            {/* Chart */}
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sortedData.map(d => ({
                    ...d,
                    totalPnL: d.avgPnL * d.trades
                  }))}
                  layout="vertical"
                  margin={{ left: 100, right: 20, top: 5, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#3f3f46' : '#e5e7eb'} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 10 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                  />
                  <YAxis
                    type="category"
                    dataKey="emotion"
                    tick={{ fill: isDark ? '#a1a1aa' : '#6b7280', fontSize: 11 }}
                    stroke={isDark ? '#52525b' : '#d1d5db'}
                    width={95}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#27272a' : '#fff',
                      border: `1px solid ${isDark ? '#3f3f46' : '#e5e7eb'}`,
                      borderRadius: '6px',
                      fontSize: '11px',
                    }}
                  />
                  <Bar
                    dataKey={chartMode === 'frequency' ? 'trades' : chartMode}
                    radius={[0, 4, 4, 0]}
                  >
                    {sortedData.map((entry, index) => {
                      let fill = '#3b82f6';
                      if (chartMode === 'avgPnL') {
                        fill = entry.avgPnL >= 0 ? '#22c55e' : '#ef4444';
                      } else if (chartMode === 'totalPnL') {
                        const totalPnL = entry.avgPnL * entry.trades;
                        fill = totalPnL >= 0 ? '#22c55e' : '#ef4444';
                      } else if (chartMode === 'avgPoints') {
                        fill = entry.avgPoints >= 0 ? '#22c55e' : '#ef4444';
                      } else if (chartMode === 'winRate') {
                        fill = entry.winRate >= 50 ? '#22c55e' : '#ef4444';
                      }
                      return <Cell key={`cell-${index}`} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                {/* Emotion - Always visible */}
                <th
                  className={`text-left py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                  onClick={() => handleSort('emotion')}
                >
                  Emotion {getSortIcon('emotion') && <span className="ml-1">{getSortIcon('emotion')}</span>}
                </th>

                {/* Trades - Expandable */}
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} transition-colors`}
                >
                  <div className="flex items-center justify-end gap-2 w-full">
                    <span onClick={() => handleSort('trades')} className="cursor-pointer hover:text-zinc-300">
                      Trades {getSortIcon('trades') && <span className="ml-1">{getSortIcon('trades')}</span>}
                    </span>
                    <button
                      onClick={() => setExpandedTrades(!expandedTrades)}
                      className={`p-0.5 rounded border transition-all ${
                        isDark
                          ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                          : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                      }`}
                      title={expandedTrades ? 'Collapse' : 'Expand'}
                    >
                      {expandedTrades ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </th>
                {expandedTrades && (
                  <th
                    className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                    onClick={() => handleSort('percentage')}
                  >
                    % {getSortIcon('percentage') && <span className="ml-1">{getSortIcon('percentage')}</span>}
                  </th>
                )}

                {/* Win Rate - Always visible */}
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'} cursor-pointer hover:${isDark ? 'text-zinc-200' : 'text-neutral-800'} transition-colors`}
                  onClick={() => handleSort('winRate')}
                >
                  Win Rate {getSortIcon('winRate') && <span className="ml-1">{getSortIcon('winRate')}</span>}
                </th>

                {/* Avg Pts (Net) - Expandable */}
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                >
                  <div className="flex items-center justify-end gap-2 w-full">
                    <span onClick={() => handleSort('avgPoints')} className="cursor-pointer hover:text-zinc-200">
                      Avg Pts (Net) {getSortIcon('avgPoints') && <span className="ml-1">{getSortIcon('avgPoints')}</span>}
                    </span>
                    <button
                      onClick={() => setExpandedAvgPts(!expandedAvgPts)}
                      className={`p-0.5 rounded border transition-all ${
                        isDark
                          ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                          : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                      }`}
                      title={expandedAvgPts ? 'Collapse' : 'Expand'}
                    >
                      {expandedAvgPts ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </th>
                {expandedAvgPts && (
                  <>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                      onClick={() => handleSort('avgPointsWin')}
                    >
                      Avg Pts (Win) {getSortIcon('avgPointsWin') && <span className="ml-1">{getSortIcon('avgPointsWin')}</span>}
                    </th>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                      onClick={() => handleSort('avgPointsLoss')}
                    >
                      Avg Pts (Loss) {getSortIcon('avgPointsLoss') && <span className="ml-1">{getSortIcon('avgPointsLoss')}</span>}
                    </th>
                  </>
                )}

                {/* Avg PnL - Expandable */}
                <th
                  className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-extrabold ${isDark ? 'text-zinc-200' : 'text-neutral-800'} transition-colors`}
                >
                  <div className="flex items-center justify-end gap-2 w-full">
                    <span onClick={() => handleSort('avgPnL')} className="cursor-pointer hover:text-zinc-100">
                      Avg PnL {getSortIcon('avgPnL') && <span className="ml-1">{getSortIcon('avgPnL')}</span>}
                    </span>
                    <button
                      onClick={() => setExpandedAvgPnL(!expandedAvgPnL)}
                      className={`p-0.5 rounded border transition-all ${
                        isDark
                          ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                          : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                      }`}
                      title={expandedAvgPnL ? 'Collapse' : 'Expand'}
                    >
                      {expandedAvgPnL ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </th>
                {expandedAvgPnL && (
                  <>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                      onClick={() => handleSort('avgWin')}
                    >
                      Avg Win {getSortIcon('avgWin') && <span className="ml-1">{getSortIcon('avgWin')}</span>}
                    </th>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                      onClick={() => handleSort('avgLoss')}
                    >
                      Avg Loss {getSortIcon('avgLoss') && <span className="ml-1">{getSortIcon('avgLoss')}</span>}
                    </th>
                  </>
                )}

                {/* Avg Lot Size - Entry only, Expandable */}
                {phase === 'Entry' && (
                  <>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                    >
                      <div className="flex items-center justify-end gap-2 w-full">
                        <span onClick={() => handleSort('avgLotSize' as keyof EmotionTableData)} className="cursor-pointer hover:text-zinc-200">
                          Avg Lot Size {getSortIcon('avgLotSize' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgLotSize' as keyof EmotionTableData)}</span>}
                        </span>
                        <button
                          onClick={() => setExpandedLotSize(!expandedLotSize)}
                          className={`p-0.5 rounded border transition-all ${
                            isDark
                              ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                              : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                          }`}
                          title={expandedLotSize ? 'Collapse' : 'Expand'}
                        >
                          {expandedLotSize ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </th>
                    {expandedLotSize && (
                      <>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgWinningLotSize' as keyof EmotionTableData)}
                        >
                          Avg Winning Lot Size {getSortIcon('avgWinningLotSize' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgWinningLotSize' as keyof EmotionTableData)}</span>}
                        </th>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgLosingLotSize' as keyof EmotionTableData)}
                        >
                          Avg Losing Lot Size {getSortIcon('avgLosingLotSize' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgLosingLotSize' as keyof EmotionTableData)}</span>}
                        </th>
                      </>
                    )}
                  </>
                )}

                {/* Avg Hold Time - Entry and In-Trade only, Expandable */}
                {(phase === 'Entry' || phase === 'In-Trade') && (
                  <>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                    >
                      <div className="flex items-center justify-end gap-2 w-full">
                        <span onClick={() => handleSort('avgHoldTime' as keyof EmotionTableData)} className="cursor-pointer hover:text-zinc-200">
                          Avg Hold Time {getSortIcon('avgHoldTime' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgHoldTime' as keyof EmotionTableData)}</span>}
                        </span>
                        <button
                          onClick={() => setExpandedHoldTime(!expandedHoldTime)}
                          className={`p-0.5 rounded border transition-all ${
                            isDark
                              ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                              : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                          }`}
                          title={expandedHoldTime ? 'Collapse' : 'Expand'}
                        >
                          {expandedHoldTime ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </th>
                    {expandedHoldTime && (
                      <>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgWinnerHoldTime' as keyof EmotionTableData)}
                        >
                          Avg Winner Hold Time {getSortIcon('avgWinnerHoldTime' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgWinnerHoldTime' as keyof EmotionTableData)}</span>}
                        </th>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgLoserHoldTime' as keyof EmotionTableData)}
                        >
                          Avg Loser Hold Time {getSortIcon('avgLoserHoldTime' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgLoserHoldTime' as keyof EmotionTableData)}</span>}
                        </th>
                      </>
                    )}
                  </>
                )}

                {/* Avg Re-Entry Time - Exit and Post-Exit only, Expandable */}
                {(phase === 'Exit' || phase === 'Post-Exit') && (
                  <>
                    <th
                      className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-bold ${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                    >
                      <div className="flex items-center justify-end gap-2 w-full">
                        <span onClick={() => handleSort('avgReEntryTime' as keyof EmotionTableData)} className="cursor-pointer hover:text-zinc-200">
                          Avg Re-Entry Time {getSortIcon('avgReEntryTime' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgReEntryTime' as keyof EmotionTableData)}</span>}
                        </span>
                        <button
                          onClick={() => setExpandedReEntry(!expandedReEntry)}
                          className={`p-0.5 rounded border transition-all ${
                            isDark
                              ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                              : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                          }`}
                          title={expandedReEntry ? 'Collapse' : 'Expand'}
                        >
                          {expandedReEntry ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </th>
                    {expandedReEntry && (
                      <>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgReEntryAfterWin' as keyof EmotionTableData)}
                        >
                          Avg Re-Entry After Win {getSortIcon('avgReEntryAfterWin' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgReEntryAfterWin' as keyof EmotionTableData)}</span>}
                        </th>
                        <th
                          className={`text-right py-3 px-3 text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'} cursor-pointer hover:${isDark ? 'text-zinc-300' : 'text-neutral-700'} transition-colors`}
                          onClick={() => handleSort('avgReEntryAfterLoss' as keyof EmotionTableData)}
                        >
                          Avg Re-Entry After Loss {getSortIcon('avgReEntryAfterLoss' as keyof EmotionTableData) && <span className="ml-1">{getSortIcon('avgReEntryAfterLoss' as keyof EmotionTableData)}</span>}
                        </th>
                      </>
                    )}
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      phase === 'Entry' ? 15 :
                      phase === 'In-Trade' ? 12 :
                      (phase === 'Exit' || phase === 'Post-Exit') ? 12 :
                      9
                    }
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No data available for this phase
                  </td>
                </tr>
              ) : (
                sortedData.map((row, idx) => (
                  <tr
                    key={`${phase}-${row.emotion}-${idx}`}
                    className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                      idx % 2 === 0
                        ? isDark ? 'bg-zinc-900/50' : 'bg-neutral-50/50'
                        : ''
                    } hover:${isDark ? 'bg-zinc-800/50' : 'bg-neutral-100/50'} transition-colors`}
                  >
                    {/* Emotion - Always visible */}
                    <td className={`py-2.5 px-3 text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                      {row.emotion}
                    </td>

                    {/* Trades - Primary */}
                    <td className={`py-2.5 px-3 text-xs text-right tabular-nums ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                      {row.trades}
                    </td>
                    {/* % - Expanded */}
                    {expandedTrades && (
                      <td className={`py-2.5 px-3 text-xs text-right tabular-nums ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                        {row.percentage.toFixed(1)}%
                      </td>
                    )}

                    {/* Win Rate - Always visible */}
                    <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-semibold ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                      {row.winRate.toFixed(1)}%
                    </td>

                    {/* Avg Pts (Net) - Primary */}
                    <td className={`py-2.5 px-3 text-xs text-right relative`}>
                      <div className="flex items-center justify-end gap-2">
                        <span className={`relative z-10 ${row.avgPoints >= 0 ? 'text-[#22c55e] dark:text-[#22c55e]' : 'text-[#ef4444] dark:text-[#ef4444]'} tabular-nums font-bold`}>
                          {row.avgPoints >= 0 ? '+' : ''}{row.avgPoints.toFixed(1)}
                        </span>
                        <div className="w-16 h-5 bg-neutral-200 dark:bg-zinc-800 rounded-sm overflow-hidden">
                          <div
                            className={`h-full ${row.avgPoints >= 0 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'} transition-all`}
                            style={{ width: `${getBarWidth(row.avgPoints)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    {/* Avg Pts (Win) and Avg Pts (Loss) - Expanded */}
                    {expandedAvgPts && (
                      <>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                          <span className="text-[#22c55e] dark:text-[#22c55e]">+{row.avgPointsWin.toFixed(1)}</span>
                        </td>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                          <span className="text-[#ef4444] dark:text-[#ef4444]">{row.avgPointsLoss >= 0 ? '+' : ''}{row.avgPointsLoss.toFixed(1)}</span>
                        </td>
                      </>
                    )}

                    {/* Avg PnL - Primary */}
                    <td className={`py-2.5 px-3 text-sm text-right tabular-nums font-extrabold`}>
                      <span className={row.avgPnL >= 0 ? 'text-[#22c55e] dark:text-[#22c55e]' : 'text-[#ef4444] dark:text-[#ef4444]'}>
                        {formatIndianCurrency(row.avgPnL)}
                      </span>
                      {data.length > 1 && row.avgPnL === maxPnL && maxPnL !== minPnL && (
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-zinc-500' : 'text-neutral-400'}`}>↑</span>
                      )}
                      {data.length > 1 && row.avgPnL === minPnL && maxPnL !== minPnL && (
                        <span className={`text-[10px] ml-1 ${isDark ? 'text-zinc-500' : 'text-neutral-400'}`}>↓</span>
                      )}
                    </td>
                    {/* Avg Win and Avg Loss - Expanded */}
                    {expandedAvgPnL && (
                      <>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                          <span className="text-[#22c55e] dark:text-[#22c55e]">{formatIndianCurrency(row.avgWin)}</span>
                        </td>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                          <span className="text-[#ef4444] dark:text-[#ef4444]">{formatIndianCurrency(row.avgLoss)}</span>
                        </td>
                      </>
                    )}

                    {/* Avg Lot Size - Entry only */}
                    {phase === 'Entry' && (
                      <>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-semibold ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                          {row.avgLotSize !== undefined ? row.avgLotSize.toFixed(1) : '—'}
                        </td>
                        {expandedLotSize && (
                          <>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#22c55e] dark:text-[#22c55e]">
                                {row.avgWinningLotSize !== undefined ? row.avgWinningLotSize.toFixed(1) : '—'}
                              </span>
                            </td>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#ef4444] dark:text-[#ef4444]">
                                {row.avgLosingLotSize !== undefined ? row.avgLosingLotSize.toFixed(1) : '—'}
                              </span>
                            </td>
                          </>
                        )}
                      </>
                    )}

                    {/* Avg Hold Time - Entry and In-Trade only */}
                    {(phase === 'Entry' || phase === 'In-Trade') && (
                      <>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-semibold ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                          {row.avgHoldTime !== undefined ? formatDuration(row.avgHoldTime) : '—'}
                        </td>
                        {expandedHoldTime && (
                          <>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#22c55e] dark:text-[#22c55e]">
                                {row.avgWinnerHoldTime !== undefined ? formatDuration(row.avgWinnerHoldTime) : '—'}
                              </span>
                            </td>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#ef4444] dark:text-[#ef4444]">
                                {row.avgLoserHoldTime !== undefined ? formatDuration(row.avgLoserHoldTime) : '—'}
                              </span>
                            </td>
                          </>
                        )}
                      </>
                    )}

                    {/* Avg Re-Entry Time - Exit and Post-Exit only */}
                    {(phase === 'Exit' || phase === 'Post-Exit') && (
                      <>
                        <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-semibold ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                          {row.avgReEntryTime !== undefined ? formatDuration(row.avgReEntryTime) : '—'}
                        </td>
                        {expandedReEntry && (
                          <>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#22c55e] dark:text-[#22c55e]">
                                {row.avgReEntryAfterWin !== undefined ? formatDuration(row.avgReEntryAfterWin) : '—'}
                              </span>
                            </td>
                            <td className={`py-2.5 px-3 text-xs text-right tabular-nums font-bold`}>
                              <span className="text-[#ef4444] dark:text-[#ef4444]">
                                {row.avgReEntryAfterLoss !== undefined ? formatDuration(row.avgReEntryAfterLoss) : '—'}
                              </span>
                            </td>
                          </>
                        )}
                      </>
                    )}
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