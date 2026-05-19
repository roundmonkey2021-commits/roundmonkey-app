import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface TradingPhase {
  id: string; // Business key: "IN-NF-OP-LV-001" (mapped from phase_id)
  assetClass: string;
  symbol: string;
  instrument: string;
  phaseType: string;
  phaseNumber: number;
  startingCapital: number;
  endingCapital?: number;
  maxLotSize: number;
  perTradeLossPoints: number;
  perTradeLossRupees: number;
  maxDailyLoss: number;
  startDate?: string;
  endDate?: string;
}

// Database row types (snake_case)
interface PhaseRow {
  id: string; // UUID (not exposed to frontend)
  user_id: string;
  phase_id: string; // Business key
  asset_class: string;
  symbol: string;
  instrument: string;
  phase_type: string;
  phase_number: number;
  starting_capital: number;
  ending_capital: number | null;
  max_lot_size: number;
  per_trade_loss_points: number;
  per_trade_loss_rupees: number;
  max_daily_loss: number;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

// Helper function to generate Phase ID in format: IN-NF-OP-PT-001
export const generatePhaseId = (phase: Partial<TradingPhase>): string => {
  // Asset Class abbreviation (2 chars)
  const assetClassMap: { [key: string]: string } = {
    'Index': 'IN',
    'Equity': 'EQ',
    'Commodity': 'CM',
  };
  const assetAbbr = assetClassMap[phase.assetClass || 'Index'] || phase.assetClass?.substring(0, 2).toUpperCase() || 'XX';

  // Symbol abbreviation (2 chars)
  const symbolMap: { [key: string]: string } = {
    'NIFTY': 'NF',
    'BANKNIFTY': 'BN',
    'FINNIFTY': 'FN',
    'MIDCPNIFTY': 'MC',
    'CRUDE': 'CR',
    'GOLD': 'GD',
    'SILVER': 'SL',
    'COPPER': 'CP',
    'NATURALGAS': 'NG',
  };
  const symbolAbbr = symbolMap[phase.symbol || ''] || phase.symbol?.substring(0, 2).toUpperCase() || 'XX';

  // Instrument abbreviation (2 chars)
  const instrumentMap: { [key: string]: string } = {
    'Options': 'OP',
    'Futures': 'FU',
    'Cash': 'CS',
  };
  const instrumentAbbr = instrumentMap[phase.instrument || 'Options'] || phase.instrument?.substring(0, 2).toUpperCase() || 'XX';

  // Phase Type abbreviation (2 chars)
  const phaseTypeMap: { [key: string]: string } = {
    'Paper': 'PT',
    'Live': 'LV',
  };
  const phaseTypeAbbr = phaseTypeMap[phase.phaseType || 'Paper'] || phase.phaseType?.substring(0, 2).toUpperCase() || 'XX';

  // Phase Number (3 digits)
  const phaseNum = (phase.phaseNumber || 1).toString().padStart(3, '0');

  return `${assetAbbr}-${symbolAbbr}-${instrumentAbbr}-${phaseTypeAbbr}-${phaseNum}`;
};

// Mapper: Frontend → Database
function toPhaseRow(phase: TradingPhase, userId: string): Omit<PhaseRow, 'id' | 'created_at' | 'updated_at'> {
  return {
    user_id: userId,
    phase_id: phase.id, // Business code
    asset_class: phase.assetClass,
    symbol: phase.symbol,
    instrument: phase.instrument,
    phase_type: phase.phaseType,
    phase_number: phase.phaseNumber,
    starting_capital: phase.startingCapital,
    ending_capital: phase.endingCapital ?? null,
    max_lot_size: phase.maxLotSize,
    per_trade_loss_points: phase.perTradeLossPoints,
    per_trade_loss_rupees: phase.perTradeLossRupees,
    max_daily_loss: phase.maxDailyLoss,
    start_date: phase.startDate ?? null,
    end_date: phase.endDate ?? null,
  };
}

// Mapper: Database → Frontend
function fromPhaseRow(row: PhaseRow): TradingPhase {
  return {
    id: row.phase_id, // Business code exposed as id
    assetClass: row.asset_class,
    symbol: row.symbol,
    instrument: row.instrument,
    phaseType: row.phase_type,
    phaseNumber: row.phase_number,
    startingCapital: row.starting_capital,
    endingCapital: row.ending_capital ?? undefined,
    maxLotSize: row.max_lot_size,
    perTradeLossPoints: row.per_trade_loss_points,
    perTradeLossRupees: row.per_trade_loss_rupees,
    maxDailyLoss: row.max_daily_loss,
    startDate: row.start_date ?? undefined,
    endDate: row.end_date ?? undefined,
  };
}

interface TradingPhasesState {
  phases: TradingPhase[];
  isLoading: boolean;
  loadPhases: () => Promise<void>;
  addPhase: (phase: TradingPhase) => Promise<void>;
  updatePhase: (phaseId: string, updates: Partial<TradingPhase>) => Promise<void>;
  deletePhase: (phaseId: string) => Promise<void>;
  bulkAddPhases: (phases: TradingPhase[]) => Promise<number>;
}

export const useTradingPhases = create<TradingPhasesState>()((set, get) => ({
  phases: [],
  isLoading: false,

  loadPhases: async () => {
    set({ isLoading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('trading_phases')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;

      const phases = (data || []).map((row: PhaseRow) => fromPhaseRow(row));
      set({ phases });
    } catch (error) {
      console.error('Error loading trading phases:', error);
      set({ phases: [] });
    } finally {
      set({ isLoading: false });
    }
  },

  addPhase: async (phase: TradingPhase) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const phaseRow = toPhaseRow(phase, user.id);

      const { error } = await supabase
        .from('trading_phases')
        .insert([phaseRow]);

      if (error) throw error;

      // Update local state
      set((state) => ({
        phases: [...state.phases, phase],
      }));
    } catch (error) {
      console.error('Error adding trading phase:', error);
      throw error;
    }
  },

  updatePhase: async (phaseId: string, updates: Partial<TradingPhase>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Get current phase to merge updates
      const currentPhase = get().phases.find(p => p.id === phaseId);
      if (!currentPhase) throw new Error('Phase not found');

      const updatedPhase = { ...currentPhase, ...updates };
      const phaseRow = toPhaseRow(updatedPhase, user.id);

      const { error } = await supabase
        .from('trading_phases')
        .update(phaseRow)
        .eq('phase_id', phaseId)
        .eq('user_id', user.id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        phases: state.phases.map((p) =>
          p.id === phaseId ? updatedPhase : p
        ),
      }));
    } catch (error) {
      console.error('Error updating trading phase:', error);
      throw error;
    }
  },

  deletePhase: async (phaseId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('trading_phases')
        .delete()
        .eq('phase_id', phaseId)
        .eq('user_id', user.id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        phases: state.phases.filter((p) => p.id !== phaseId),
      }));
    } catch (error) {
      console.error('Error deleting trading phase:', error);
      throw error;
    }
  },

  bulkAddPhases: async (phases: TradingPhase[]): Promise<number> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (phases.length === 0) return 0;

      // Convert all phases to rows
      const phaseRows = phases.map(phase => toPhaseRow(phase, user.id));

      // Single bulk insert
      const { error, count } = await supabase
        .from('trading_phases')
        .insert(phaseRows);

      if (error) throw error;

      // Update local state
      set((state) => ({
        phases: [...state.phases, ...phases],
      }));

      return count || phases.length;
    } catch (error) {
      console.error('Error bulk adding trading phases:', error);
      throw error;
    }
  },
}));
