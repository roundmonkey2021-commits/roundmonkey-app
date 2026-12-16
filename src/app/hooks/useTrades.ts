import { useState } from "react";
import { supabase } from "../lib/supabase";

export interface Trade {
  id: string;
  timestamp: string;
  symbol: string;
  optionType: "call" | "put";
  strikePrice: number;
  expiryDate: string;
  tradeBasedOn?: string;
  action: "buy" | "sell";
  quantity: number;
  entryPremium: number;
  exitPremium?: number;
  totalInvested?: number;
  charges?: number;
  planEntryPrice?: number;
  planExitPrice?: number;
  planStopLoss?: number;
  planLotSize?: number; // Planned lot size (what trader intended to trade)
  planQuantity?: number; // Planned quantity (what trader intended to trade)
  planAction?: "buy" | "sell"; // Planned action
  planLotUnitSize?: number; // Units per lot (e.g., 65 for NIFTY)
  assetClass?: string;
  instrument?: string;
  day?: string;
  entryTime?: string;
  exitTime?: string;
  exitDate?: string;
  notes?: string;
  isPlanned?: boolean;
  setup?: string;
  entryOrderType?: "limit" | "market";
  exitOrderType?: "limit" | "market";
  lotSize?: number; // Actual lot size executed
  lotUnitSize?: number; // Units per lot for actual entry (e.g., 65 for NIFTY)
  allowedLotSize?: number; // Maximum lot size allowed for the current trading phase
  phase?: string; // Trading phase/campaign (e.g., "Phase 1", "Phase 2", "Phase 3")
  exitReason?: string;
  earlyExit?: boolean;
  slModified?: boolean; // FIXED: "Was SL Modified?" radio button value
  modifiedSL?: string; // FIXED: New SL value (text input) - changed from boolean to string
  slModificationReason?: string; // FIXED: Reason for SL modification
  modifiedSLReason?: string; // LEGACY: Keep for backward compatibility
  isTrailingSL?: boolean; // FIXED: "Trailing SL" radio button value
  symbolPrice?: number;
  entryEmotions?: string;
  entryEmotionNotes?: string;
  inTradeEmotions?: string;
  inTradeEmotionNotes?: string;
  exitEmotions?: string;
  exitEmotionNotes?: string;
  postExitEmotions?: string;
  postExitEmotionNotes?: string;
  symbolChart?: string;
  giftNiftyChart?: string;
  callChart?: string;
  putChart?: string;
  userId?: string;
}

// Database row type (snake_case from Postgres)
interface TradeRow {
  id: string;
  user_id: string;
  timestamp: string;
  symbol: string;
  option_type: string;
  strike_price: number;
  expiry_date: string;
  tradeBasedOn?: string;
  action: string;
  quantity: number;
  entry_premium: number;
  exit_premium?: number;
  total_invested?: number;
  charges?: number;
  plan_entry_price?: number;
  plan_exit_price?: number;
  plan_stop_loss?: number;
  plan_lot_size?: number;
  plan_quantity?: number;
  plan_action?: string;
  plan_lot_unit_size?: number;
  asset_class?: string;
  instrument?: string;
  day?: string;
  entry_time?: string;
  exit_time?: string;
  exit_date?: string;
  notes?: string;
  is_planned?: boolean;
  setup?: string;
  entry_order_type?: string;
  exit_order_type?: string;
  lot_size?: number;
  lot_unit_size?: number;
  allowed_lot_size?: number;
  phase?: string;
  exit_reason?: string;
  early_exit?: boolean;
  sl_modified?: boolean;
  modified_sl?: string;
  sl_modification_reason?: string;
  modified_sl_reason?: string;
  is_trailing_sl?: boolean;
  symbol_price?: number;
  entry_emotions?: string;
  entry_emotion_notes?: string;
  in_trade_emotions?: string;
  in_trade_emotion_notes?: string;
  exit_emotions?: string;
  exit_emotion_notes?: string;
  post_exit_emotions?: string;
  post_exit_emotion_notes?: string;
  symbol_chart?: string;
  gift_nifty_chart?: string;
  call_chart?: string;
  put_chart?: string;
  created_at?: string;
  updated_at?: string;
}

// Convert Trade (camelCase) to TradeRow (snake_case)
function toTradeRow(trade: Trade, userId: string): Partial<TradeRow> {
  return {
    id: trade.id,
    user_id: userId,
    timestamp: trade.timestamp,
    symbol: trade.symbol,
    option_type: trade.optionType,
    strike_price: trade.strikePrice,
    expiry_date: trade.expiryDate,
    tradeBasedOn: trade.tradeBasedOn,
    action: trade.action,
    quantity: trade.quantity,
    entry_premium: trade.entryPremium,
    exit_premium: trade.exitPremium,
    total_invested: trade.totalInvested,
    charges: trade.charges,
    plan_entry_price: trade.planEntryPrice,
    plan_exit_price: trade.planExitPrice,
    plan_stop_loss: trade.planStopLoss,
    plan_lot_size: trade.planLotSize,
    plan_quantity: trade.planQuantity,
    plan_action: trade.planAction,
    plan_lot_unit_size: trade.planLotUnitSize,
    asset_class: trade.assetClass,
    instrument: trade.instrument,
    day: trade.day,
    entry_time: trade.entryTime,
    exit_time: trade.exitTime,
    exit_date: trade.exitDate,
    notes: trade.notes,
    is_planned: trade.isPlanned,
    setup: trade.setup,
    entry_order_type: trade.entryOrderType,
    exit_order_type: trade.exitOrderType,
    lot_size: trade.lotSize,
    lot_unit_size: trade.lotUnitSize,
    allowed_lot_size: trade.allowedLotSize,
    phase: trade.phase,
    exit_reason: trade.exitReason,
    early_exit: trade.earlyExit,
    sl_modified: trade.slModified,
    modified_sl: trade.modifiedSL,
    sl_modification_reason: trade.slModificationReason,
    modified_sl_reason: trade.modifiedSLReason,
    is_trailing_sl: trade.isTrailingSL,
    symbol_price: trade.symbolPrice,
    entry_emotions: trade.entryEmotions,
    entry_emotion_notes: trade.entryEmotionNotes,
    in_trade_emotions: trade.inTradeEmotions,
    in_trade_emotion_notes: trade.inTradeEmotionNotes,
    exit_emotions: trade.exitEmotions,
    exit_emotion_notes: trade.exitEmotionNotes,
    post_exit_emotions: trade.postExitEmotions,
    post_exit_emotion_notes: trade.postExitEmotionNotes,
    symbol_chart: trade.symbolChart,
    gift_nifty_chart: trade.giftNiftyChart,
    call_chart: trade.callChart,
    put_chart: trade.putChart,
  };
}

// Convert TradeRow (snake_case) to Trade (camelCase)
function fromTradeRow(row: TradeRow): Trade {
  return {
    id: row.id,
    userId: row.user_id,
    timestamp: row.timestamp,
    symbol: row.symbol,
    optionType: row.option_type as "call" | "put",
    strikePrice: row.strike_price,
    expiryDate: row.expiry_date,
    action: row.action as "buy" | "sell",
    tradeBasedOn: row.tradeBasedOn,
    quantity: row.quantity,
    entryPremium: row.entry_premium,
    exitPremium: row.exit_premium,
    totalInvested: row.total_invested,
    charges: row.charges != null ? Number(row.charges) : 0,
    planEntryPrice: row.plan_entry_price,
    planExitPrice: row.plan_exit_price,
    planStopLoss: row.plan_stop_loss,
    planLotSize: row.plan_lot_size,
    planQuantity: row.plan_quantity,
    planAction: row.plan_action as "buy" | "sell" | undefined,
    planLotUnitSize: row.plan_lot_unit_size,
    assetClass: row.asset_class,
    instrument: row.instrument,
    day: row.day,
    entryTime: row.entry_time,
    exitTime: row.exit_time,
    exitDate: row.exit_date,
    notes: row.notes,
    isPlanned: row.is_planned,
    setup: row.setup,
    entryOrderType: row.entry_order_type as "limit" | "market" | undefined,
    exitOrderType: row.exit_order_type as "limit" | "market" | undefined,
    lotSize: row.lot_size,
    lotUnitSize: row.lot_unit_size,
    allowedLotSize: row.allowed_lot_size,
    phase: row.phase,
    exitReason: row.exit_reason,
    earlyExit: row.early_exit,
    slModified: row.sl_modified,
    modifiedSL: row.modified_sl,
    slModificationReason: row.sl_modification_reason,
    modifiedSLReason: row.modified_sl_reason,
    isTrailingSL: row.is_trailing_sl,
    symbolPrice: row.symbol_price,
    entryEmotions: row.entry_emotions,
    entryEmotionNotes: row.entry_emotion_notes,
    inTradeEmotions: row.in_trade_emotions,
    inTradeEmotionNotes: row.in_trade_emotion_notes,
    exitEmotions: row.exit_emotions,
    exitEmotionNotes: row.exit_emotion_notes,
    postExitEmotions: row.post_exit_emotions,
    postExitEmotionNotes: row.post_exit_emotion_notes,
    symbolChart: row.symbol_chart,
    giftNiftyChart: row.gift_nifty_chart,
    callChart: row.call_chart,
    putChart: row.put_chart,
  };
}

export function useTrades() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load trades from trades table
  const loadTrades = async () => {
    if (isInitialized) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .order('timestamp', { ascending: false });

      if (error) throw error;

      const loadedTrades = (data || []).map(fromTradeRow);
      setTrades(loadedTrades);
      setIsInitialized(true);
      console.log(`Loaded ${loadedTrades.length} trades from database`);
    } catch (error) {
      console.error('Error loading trades:', error);
      setTrades([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Add trade
  const addTrade = async (trade: Trade) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const newTrade: Trade = {
        ...trade,
        id: `trade-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        userId: user.id,
      };

      const { error } = await supabase
        .from('trades')
        .insert([toTradeRow(newTrade, user.id)]);

      if (error) throw error;

      setTrades((prev) => [newTrade, ...prev]);
    } catch (error) {
      console.error('Error adding trade:', error);
      throw error;
    }
  };

  // Update trade
  const updateTrade = async (id: string, updates: Partial<Trade>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('trades')
        .update(toTradeRow(updates as Trade, user.id))
        .eq('id', id);

      if (error) throw error;

      setTrades((prev) =>
        prev.map((trade) => (trade.id === id ? { ...trade, ...updates } : trade))
      );
    } catch (error) {
      console.error('Error updating trade:', error);
      throw error;
    }
  };

  // Delete trade
  const deleteTrade = async (id: string) => {
    try {
      const { error } = await supabase
        .from('trades')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setTrades((prev) => prev.filter((trade) => trade.id !== id));
    } catch (error) {
      console.error('Error deleting trade:', error);
      throw error;
    }
  };

  // Bulk add trades (for CSV import)
  const bulkAddTrades = async (tradesToAdd: Trade[]) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Prepare trades with IDs and user_id
      const newTrades: Trade[] = tradesToAdd.map(trade => ({
        ...trade,
        id: trade.id || `trade-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        userId: user.id,
      }));

      // Convert to database rows
      const rows = newTrades.map(trade => toTradeRow(trade, user.id));

      // Bulk insert all trades in a single query
      const { error } = await supabase
        .from('trades')
        .insert(rows);

      if (error) throw error;

      // Update local state
      setTrades((prev) => [...newTrades, ...prev]);

      return newTrades.length;
    } catch (error) {
      console.error('Error bulk adding trades:', error);
      throw error;
    }
  };

  // Bulk delete all trades for current user
  const bulkDeleteAllTrades = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Delete all trades for this user in a single query
      const { error } = await supabase
        .from('trades')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;

      // Clear local state
      setTrades([]);
    } catch (error) {
      console.error('Error bulk deleting trades:', error);
      throw error;
    }
  };

  return { trades, loadTrades, addTrade, updateTrade, deleteTrade, bulkAddTrades, bulkDeleteAllTrades, isLoading };
}