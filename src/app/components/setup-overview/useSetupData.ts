import { useMemo } from 'react';
import { Trade } from '../../hooks/useTrades';
import { calculatePnL, calculatePointsCaptured } from '../../utils/tradeCalculations';

export interface SetupMetrics {
  setup: string;
  trades: number;
  winRate: number;
  avgPnL: number;
  profitFactor: number;
  expectancy: number;
  avgHoldTime: number; // in minutes
  maxDrawdown: number;
  last10Trades: number[];
  trend: 'up' | 'down' | 'neutral';
  totalProfit: number;
  totalLoss: number;
  winningTrades: number;
  losingTrades: number;
  avgWin: number;
  avgLoss: number;
  bestTrade: number;
  worstTrade: number;
  // Points metrics
  avgPointsNet: number;
  avgPointsWin: number;
  avgPointsLoss: number;
  // Additional metrics
  plannedRate: number;
  earlyExitRate: number;
  slModifiedRate: number;
  trailingSlRate: number;
  // Time analysis
  bestWeekday: string;
  bestTimeBlock: string;
  recentFormWinRate: number; // Last 10 trades win rate
  // Emotion analysis
  dominantEntryEmotion: string;
  dominantExitEmotion: string;
}

// Normalize setup name
export function normalizeSetupName(setup: string | undefined): string {
  if (!setup || setup.trim() === '') return 'Unspecified';
  return setup.trim().split(' ').map(word =>
    word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  ).join(' ');
}

// Calculate hold time in minutes (supports same-day and multi-day trades)
function calculateHoldTime(trade: Trade): number {
  if (!trade.entryTime || !trade.exitTime) return 0;

  try {
    // Convert 12-hour format to 24-hour if needed
    const convertTo24Hour = (time: string): string => {
      time = time.trim();

      if (time.includes('AM') || time.includes('PM')) {
        const [timeStr, period] = time.split(' ');
        let [hours, minutes] = timeStr.split(':').map(Number);

        if (period === 'PM' && hours !== 12) {
          hours += 12;
        } else if (period === 'AM' && hours === 12) {
          hours = 0;
        }

        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      }
      return time;
    };

    const entry24 = convertTo24Hour(trade.entryTime);
    const exit24 = convertTo24Hour(trade.exitTime);

    const [entryHour, entryMin] = entry24.split(':').map(Number);
    const [exitHour, exitMin] = exit24.split(':').map(Number);

    // If we have different dates, calculate properly with dates
    if (trade.exitDate && trade.exitDate !== trade.timestamp) {
      const entryDate = new Date(trade.timestamp);
      const exitDate = new Date(trade.exitDate);

      entryDate.setHours(entryHour, entryMin, 0, 0);
      exitDate.setHours(exitHour, exitMin, 0, 0);

      return (exitDate.getTime() - entryDate.getTime()) / (1000 * 60);
    }

    // Same day trade - simple minute calculation
    const entryMinutes = entryHour * 60 + entryMin;
    const exitMinutes = exitHour * 60 + exitMin;

    return exitMinutes - entryMinutes;
  } catch (error) {
    console.error('Error calculating hold time:', error);
    return 0;
  }
}

// Get weekday from date
function getWeekday(dateString: string): string {
  const date = new Date(dateString);
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()];
}

// Get time block from time string
function getTimeBlock(timeString: string | undefined): string {
  if (!timeString) return 'Unknown';
  const hour = parseInt(timeString.split(':')[0]);

  if (hour >= 9 && hour < 11) return 'Morning (9-11)';
  if (hour >= 11 && hour < 13) return 'Midday (11-13)';
  if (hour >= 13 && hour < 15) return 'Afternoon (13-15)';
  if (hour >= 15 && hour < 16) return 'Closing (15-16)';
  return 'Other';
}

export function useSetupData(trades: Trade[]) {
  const setupMetrics = useMemo(() => {
    // Group trades by setup
    const tradesBySetup = new Map<string, Trade[]>();

    trades.forEach(trade => {
      const setup = normalizeSetupName(trade.setup);
      if (!tradesBySetup.has(setup)) {
        tradesBySetup.set(setup, []);
      }
      tradesBySetup.get(setup)!.push(trade);
    });

    // Calculate metrics for each setup
    const metrics: SetupMetrics[] = [];

    const getSortTs = (t: any): number => {
      if (t.timestamp) {
        const ts = new Date(t.timestamp).getTime();
        if (!isNaN(ts)) return ts;
      }
      const d = t.exitDate || t.entryDate;
      const tm = t.exitTime || t.entryTime || '00:00';
      if (d) {
        const dt = new Date(`${d}T${tm.length === 5 ? `${tm}:00` : tm}`);
        if (!isNaN(dt.getTime())) return dt.getTime();
      }
      return 0;
    };

    tradesBySetup.forEach((setupTrades, setup) => {
      // Only include closed trades, sorted chronologically (oldest -> newest)
      const closedTrades = setupTrades
        .filter(t => calculatePnL(t) !== undefined)
        .sort((a, b) => getSortTs(a) - getSortTs(b));

      if (closedTrades.length === 0) {
        return;
      }


      const winningTrades = closedTrades.filter(t => calculatePnL(t)! > 0);
      const losingTrades = closedTrades.filter(t => calculatePnL(t)! < 0);

      const totalProfit = winningTrades.reduce((sum, t) => sum + calculatePnL(t)!, 0);
      const totalLoss = losingTrades.reduce((sum, t) => sum + calculatePnL(t)!, 0);
      const netPnL = totalProfit + totalLoss;

      const avgProfit = winningTrades.length > 0 ? totalProfit / winningTrades.length : 0;
      const avgLoss = losingTrades.length > 0 ? totalLoss / losingTrades.length : 0;

      // Points calculations
      const allPoints = closedTrades.map(t => calculatePointsCaptured(t)).filter(p => p !== null) as number[];
      const winPoints = winningTrades.map(t => calculatePointsCaptured(t)).filter(p => p !== null) as number[];
      const lossPoints = losingTrades.map(t => calculatePointsCaptured(t)).filter(p => p !== null) as number[];

      const avgPointsNet = allPoints.length > 0 ? allPoints.reduce((sum, p) => sum + p, 0) / allPoints.length : 0;
      const avgPointsWin = winPoints.length > 0 ? winPoints.reduce((sum, p) => sum + p, 0) / winPoints.length : 0;
      const avgPointsLoss = lossPoints.length > 0 ? lossPoints.reduce((sum, p) => sum + p, 0) / lossPoints.length : 0;

      const winRate = (winningTrades.length / closedTrades.length) * 100;
      const avgPnL = netPnL / closedTrades.length;
      const profitFactor = Math.abs(totalLoss) > 0 ? totalProfit / Math.abs(totalLoss) : (totalProfit > 0 ? Infinity : 0);
      const expectancy = avgPnL;

      // Hold time - debug first trade for each setup
      if (closedTrades.length > 0) {
        const sampleTrade = closedTrades[0];
        console.log(`[${setup}] First trade hold time check:`, {
          id: sampleTrade.id?.substring(0, 8),
          timestamp: sampleTrade.timestamp,
          entryTime: sampleTrade.entryTime,
          exitDate: sampleTrade.exitDate,
          exitTime: sampleTrade.exitTime,
          hasExitPremium: sampleTrade.exitPremium !== undefined
        });
      }

      const holdTimes = closedTrades.map(t => calculateHoldTime(t)).filter(t => t > 0);
      const avgHoldTime = holdTimes.length > 0 ? holdTimes.reduce((sum, t) => sum + t, 0) / holdTimes.length : 0;

      console.log(`[${setup}] Hold time stats:`, {
        totalTrades: closedTrades.length,
        validHoldTimes: holdTimes.length,
        avgHoldTime: avgHoldTime.toFixed(1)
      });

      // Max drawdown calculation
      let runningPnL = 0;
      let peak = 0;
      let maxDD = 0;

      closedTrades.forEach(t => {
        runningPnL += calculatePnL(t)!;
        if (runningPnL > peak) peak = runningPnL;
        const dd = peak - runningPnL;
        if (dd > maxDD) maxDD = dd;
      });

      // Last 10 trades PnL (newest first, matching Recent Trades list)
      const last10 = closedTrades.slice(-10).reverse().map(t => calculatePnL(t)!);


      // Trend calculation (based on last 10 vs previous trades)
      let trend: 'up' | 'down' | 'neutral' = 'neutral';
      if (closedTrades.length >= 20) {
        const recentAvg = last10.reduce((sum, pnl) => sum + pnl, 0) / last10.length;
        const previousAvg = closedTrades.slice(-20, -10).reduce((sum, t) => sum + calculatePnL(t)!, 0) / 10;
        if (recentAvg > previousAvg * 1.1) trend = 'up';
        else if (recentAvg < previousAvg * 0.9) trend = 'down';
      }

      // Discipline metrics
      const plannedTrades = closedTrades.filter(t => t.isPlanned);
      const earlyExits = closedTrades.filter(t => t.earlyExit);
      const slModified = closedTrades.filter(t => t.slModified);
      const trailingSl = closedTrades.filter(t => t.isTrailingSL);

      const plannedRate = (plannedTrades.length / closedTrades.length) * 100;
      const earlyExitRate = (earlyExits.length / closedTrades.length) * 100;
      const slModifiedRate = (slModified.length / closedTrades.length) * 100;
      const trailingSlRate = (trailingSl.length / closedTrades.length) * 100;

      // Time analysis
      const weekdayPnL = new Map<string, number[]>();
      const timeBlockPnL = new Map<string, number[]>();

      closedTrades.forEach(t => {
        const pnl = calculatePnL(t)!;
        const weekday = getWeekday(t.timestamp);
        const timeBlock = getTimeBlock(t.entryTime);

        if (!weekdayPnL.has(weekday)) weekdayPnL.set(weekday, []);
        weekdayPnL.get(weekday)!.push(pnl);

        if (!timeBlockPnL.has(timeBlock)) timeBlockPnL.set(timeBlock, []);
        timeBlockPnL.get(timeBlock)!.push(pnl);
      });

      let bestWeekday = 'N/A';
      let bestWeekdayAvg = -Infinity;
      weekdayPnL.forEach((pnls, day) => {
        const avg = pnls.reduce((sum, p) => sum + p, 0) / pnls.length;
        if (avg > bestWeekdayAvg) {
          bestWeekdayAvg = avg;
          bestWeekday = day;
        }
      });

      let bestTimeBlock = 'N/A';
      let bestTimeBlockAvg = -Infinity;
      timeBlockPnL.forEach((pnls, block) => {
        const avg = pnls.reduce((sum, p) => sum + p, 0) / pnls.length;
        if (avg > bestTimeBlockAvg) {
          bestTimeBlockAvg = avg;
          bestTimeBlock = block;
        }
      });

      // Recent form (last 10 trades)
      const recentWins = last10.filter(pnl => pnl > 0).length;
      const recentFormWinRate = last10.length > 0 ? (recentWins / last10.length) * 100 : 0;

      // Emotion analysis
      const entryEmotions = closedTrades.map(t => t.entryEmotions).filter(e => e);
      const exitEmotions = closedTrades.map(t => t.exitEmotions).filter(e => e);

      const emotionCounts = (emotions: string[]) => {
        const counts = new Map<string, number>();
        emotions.forEach(e => counts.set(e, (counts.get(e) || 0) + 1));
        return counts;
      };

      const entryCounts = emotionCounts(entryEmotions as string[]);
      const exitCounts = emotionCounts(exitEmotions as string[]);

      let dominantEntry = 'N/A';
      let maxEntryCount = 0;
      entryCounts.forEach((count, emotion) => {
        if (count > maxEntryCount) {
          maxEntryCount = count;
          dominantEntry = emotion;
        }
      });

      let dominantExit = 'N/A';
      let maxExitCount = 0;
      exitCounts.forEach((count, emotion) => {
        if (count > maxExitCount) {
          maxExitCount = count;
          dominantExit = emotion;
        }
      });

      // Best and worst trades
      const allPnLs = closedTrades.map(t => calculatePnL(t)!);
      const bestTrade = Math.max(...allPnLs);
      const worstTrade = Math.min(...allPnLs);

      metrics.push({
        setup,
        trades: closedTrades.length,
        winRate,
        avgPnL,
        profitFactor,
        expectancy,
        avgHoldTime,
        maxDrawdown: maxDD,
        last10Trades: last10,
        trend,
        totalProfit,
        totalLoss,
        winningTrades: winningTrades.length,
        losingTrades: losingTrades.length,
        avgWin: avgProfit,
        avgLoss,
        bestTrade,
        worstTrade,
        avgPointsNet,
        avgPointsWin,
        avgPointsLoss,
        plannedRate,
        earlyExitRate,
        slModifiedRate,
        trailingSlRate,
        bestWeekday,
        bestTimeBlock,
        recentFormWinRate,
        dominantEntryEmotion: dominantEntry,
        dominantExitEmotion: dominantExit
      });
    });

    // Sort by total trades by default
    return metrics.sort((a, b) => b.trades - a.trades);
  }, [trades]);

  return { setupMetrics };
}
