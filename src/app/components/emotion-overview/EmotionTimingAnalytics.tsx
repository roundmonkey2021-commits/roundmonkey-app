import { useMemo, useState, Fragment } from 'react';
import { Card, CardContent } from '../ui/card';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { getEmotionFieldFromTrade } from './useEmotionData';

interface Trade {
  entryTime?: string;
  entryEmotions?: string;
  inTradeEmotions?: string;
  exitEmotions?: string;
  postExitEmotions?: string;
  [key: string]: any;
}

interface EmotionTimingAnalyticsProps {
  trades: Trade[];
  isDark: boolean;
}

export function EmotionTimingAnalytics({ trades, isDark }: EmotionTimingAnalyticsProps) {
  const [expandedWindow, setExpandedWindow] = useState<string | null>(null);

  // Convert time to minutes from 9:15
  const timeToMinutes = (timeStr: string): number => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return (hours - 9) * 60 + minutes - 15;
  };

  // Convert minutes to time string
  const minutesToTime = (minutes: number): string => {
    const totalMinutes = minutes + 9 * 60 + 15;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  // Generate 15-minute time buckets (PRIMARY view)
  const generate15MinBuckets = () => {
    const buckets = [];
    for (let i = 0; i < 375; i += 15) {
      const start = minutesToTime(i);
      const end = minutesToTime(Math.min(i + 15, 375));
      buckets.push({ label: `${start}–${end}`, start: i, end: i + 15 });
    }
    return buckets;
  };

  // Generate 3-minute buckets for a specific 15-min window (DRILLDOWN)
  const generate3MinBuckets = (windowStart: number, windowEnd: number) => {
    const buckets = [];
    for (let i = windowStart; i < windowEnd; i += 3) {
      const start = minutesToTime(i);
      const end = minutesToTime(Math.min(i + 3, windowEnd));
      buckets.push({ label: `${start}–${end}`, start: i, end: i + 3 });
    }
    return buckets;
  };

  // Analyze 15-min timing windows with emotional behavior across all stages
  const timingData = useMemo(() => {
    const buckets = generate15MinBuckets();

    return buckets.map(bucket => {
      const bucketTrades: Trade[] = [];
      const entryEmotionCounts: Record<string, number> = {};
      const inTradeEmotionCounts: Record<string, number> = {};
      const exitEmotionCounts: Record<string, number> = {};
      const postExitEmotionCounts: Record<string, number> = {};

      trades.forEach(trade => {
        if (!trade.entryTime) return;

        const minutes = timeToMinutes(trade.entryTime);
        if (minutes >= bucket.start && minutes < bucket.end) {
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
        label: bucket.label,
        start: bucket.start,
        end: bucket.end,
        entryEmotions: getDominant(entryEmotionCounts),
        inTradeEmotions: getDominant(inTradeEmotionCounts),
        exitEmotions: getDominant(exitEmotionCounts),
        postExitEmotions: getDominant(postExitEmotionCounts),
      };
    }).filter(data =>
      data.entryEmotions.length > 0 ||
      data.inTradeEmotions.length > 0 ||
      data.exitEmotions.length > 0 ||
      data.postExitEmotions.length > 0
    ); // Hide empty windows
  }, [trades]);

  // Get 3-min drilldown data for expanded window
  const get3MinDrilldown = (windowLabel: string) => {
    const window = timingData.find(w => w.label === windowLabel);
    if (!window) return [];

    const buckets = generate3MinBuckets(window.start, window.end);

    return buckets.map(bucket => {
      const entryEmotionCounts: Record<string, number> = {};
      const inTradeEmotionCounts: Record<string, number> = {};
      const exitEmotionCounts: Record<string, number> = {};
      const postExitEmotionCounts: Record<string, number> = {};

      trades.forEach(trade => {
        if (!trade.entryTime) return;

        const minutes = timeToMinutes(trade.entryTime);
        if (minutes >= bucket.start && minutes < bucket.end) {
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

      const getDominant = (counts: Record<string, number>, limit = 2) =>
        Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, limit)
          .map(([emotion]) => emotion);

      return {
        label: bucket.label,
        entryEmotions: getDominant(entryEmotionCounts, 2),
        inTradeEmotions: getDominant(inTradeEmotionCounts, 2),
        exitEmotions: getDominant(exitEmotionCounts, 2),
        postExitEmotions: getDominant(postExitEmotionCounts, 2),
      };
    });
    // Show ALL 3-minute intervals, even if empty
  };

  return (
    <Card className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} shadow-sm`}>
      <CardContent className="pt-6">
        <div className="mb-4">
          <h3 className={`text-lg font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            Intraday Emotional Context
          </h3>
          <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            How emotional behavior evolves through the trading day
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={`border-b-2 ${isDark ? 'border-zinc-700' : 'border-neutral-300'}`}>
                <th className={`text-left py-3 px-3 text-xs uppercase tracking-widest font-semibold ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Time Window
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
                <th className={`w-10 py-3 px-3`}></th>
              </tr>
            </thead>
            <tbody>
              {timingData.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className={`text-center py-8 text-sm ${isDark ? 'text-zinc-600' : 'text-neutral-400'}`}
                  >
                    No timing data available
                  </td>
                </tr>
              ) : (
                <>
                  {timingData.map((item, idx) => (
                    <Fragment key={`window-${idx}`}>
                      <tr
                        className={`border-b ${isDark ? 'border-zinc-800' : 'border-neutral-100'} ${
                          idx % 2 === 0
                            ? isDark ? 'bg-zinc-900/50' : 'bg-neutral-50/50'
                            : ''
                        } hover:${isDark ? 'bg-zinc-800/50' : 'bg-neutral-100/50'} transition-colors`}
                      >
                        <td className={`py-2.5 px-3 font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                          {item.label}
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
                        <td className={`py-2.5 px-3`}>
                          <button
                            onClick={() => setExpandedWindow(expandedWindow === item.label ? null : item.label)}
                            className={`p-0.5 rounded border transition-all ${
                              isDark
                                ? 'border-zinc-600 bg-zinc-800/50 hover:bg-zinc-700 hover:border-zinc-500'
                                : 'border-neutral-300 bg-neutral-100/50 hover:bg-neutral-200 hover:border-neutral-400'
                            }`}
                            title={expandedWindow === item.label ? 'Collapse 3-min view' : 'Expand to 3-min view'}
                          >
                            {expandedWindow === item.label ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {/* 3-min drilldown */}
                      {expandedWindow === item.label && get3MinDrilldown(item.label).map((subItem, subIdx) => (
                        <tr
                          key={`${idx}-${subIdx}`}
                          className={`border-b ${isDark ? 'border-zinc-800/50 bg-zinc-800/30' : 'border-neutral-100/50 bg-neutral-100/30'}`}
                        >
                          <td className={`py-1.5 px-3 pl-8 text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            {subItem.label}
                          </td>
                          <td className={`py-1.5 px-3 text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            {subItem.entryEmotions.length > 0 ? subItem.entryEmotions.join(', ') : '—'}
                          </td>
                          <td className={`py-1.5 px-3 text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            {subItem.inTradeEmotions.length > 0 ? subItem.inTradeEmotions.join(', ') : '—'}
                          </td>
                          <td className={`py-1.5 px-3 text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            {subItem.exitEmotions.length > 0 ? subItem.exitEmotions.join(', ') : '—'}
                          </td>
                          <td className={`py-1.5 px-3 text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                            {subItem.postExitEmotions.length > 0 ? subItem.postExitEmotions.join(', ') : '—'}
                          </td>
                          <td></td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
