import { Trade } from "../hooks/useTrades";

/**
 * Get the chronological timestamp for a trade based on ENTRY date + ENTRY time.
 */
export const getTradeEntryTimestamp = (trade: {
  timestamp?: string;
  day?: string;
  entryTime?: string;
}): number => {
  // If timestamp already contains the complete entry date/time,
  // use it directly.
  if (trade.timestamp) {
    const timestamp = new Date(trade.timestamp).getTime();

    if (!Number.isNaN(timestamp)) {
      return timestamp;
    }
  }

  // Otherwise combine the trade's entry DATE and entry TIME.
  const dateStr = trade.day || '';
  const timeStr = trade.entryTime || '00:00';

  const match = timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);

  if (match) {
    let hours = Number(match[1]);
    const minutes = match[2];
    const period = match[3]?.toUpperCase();

    if (period === 'PM' && hours !== 12) {
      hours += 12;
    }

    if (period === 'AM' && hours === 12) {
      hours = 0;
    }

    const normalizedTime =
      `${String(hours).padStart(2, '0')}:${minutes}`;

    return new Date(`${dateStr}T${normalizedTime}`).getTime();
  }

  return new Date(`${dateStr}T${timeStr}`).getTime();
};


/**
 * Sort trades chronologically by ENTRY date + ENTRY time.
 *
 * This is the single ordering that should be used when
 * assigning Trade #1, #2, #3, etc.
 */
export const sortTradesByEntryTime = <T extends {
  timestamp?: string;
  day?: string;
  entryTime?: string;
}>(trades: T[]): T[] => {
  return [...trades].sort(
    (a, b) =>
      getTradeEntryTimestamp(a) - getTradeEntryTimestamp(b)
  );
};