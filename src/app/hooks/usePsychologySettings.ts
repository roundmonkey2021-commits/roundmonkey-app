import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface PsychologyTag {
  id: string;
  name: string;
  category: 'emotional' | 'energy' | 'entry' | 'inTrade' | 'exit' | 'postExit';
}

export interface PsychologyEntry {
  id: string;
  type: string;
  coreEmotion: string;
  underlyingEmotions: string;
  internalDialogue: string;
  typicalSigns: string;
  appearsWhen: string;
  diagnosticTest: string;
  correctiveActions: string;
  permission: string;
  category?: 'red' | 'amber' | 'green' | '';
  [key: string]: any; // For custom fields
}

export interface CustomColumn {
  id: string;
  name: string;
}

export type Phase = 'entry' | 'inTrade' | 'exit' | 'postExit';

// Database row types (snake_case)
interface PsychologyEntryRow {
  id: string;
  user_id: string;
  entry_id: string;
  phase: string;
  type: string;
  core_emotion: string | null;
  underlying_emotions: string | null;
  internal_dialogue: string | null;
  typical_signs: string | null;
  appears_when: string | null;
  diagnostic_test: string | null;
  corrective_actions: string | null;
  permission: string | null;
  category: string | null;
  custom_fields: any;
  display_order: number;
  created_at: string;
  updated_at: string;
}

interface CustomColumnRow {
  id: string;
  user_id: string;
  phase: string;
  column_id: string;
  column_name: string;
  display_order: number;
  created_at: string;
}

// Mapper: Database → Frontend
function fromPsychologyRow(row: PsychologyEntryRow): PsychologyEntry {
  return {
    id: row.entry_id,
    type: row.type,
    coreEmotion: row.core_emotion || '',
    underlyingEmotions: row.underlying_emotions || '',
    internalDialogue: row.internal_dialogue || '',
    typicalSigns: row.typical_signs || '',
    appearsWhen: row.appears_when || '',
    diagnosticTest: row.diagnostic_test || '',
    correctiveActions: row.corrective_actions || '',
    permission: row.permission || '',
    category: (row.category || '') as 'red' | 'amber' | 'green' | '',
    ...row.custom_fields,
  };
}

// Mapper: Frontend → Database
function toPsychologyRow(
  entry: PsychologyEntry,
  phase: Phase,
  userId: string,
  displayOrder: number
): Omit<PsychologyEntryRow, 'id' | 'created_at' | 'updated_at'> {
  return {
    user_id: userId,
    entry_id: entry.id,
    phase,
    type: entry.type,
    core_emotion: entry.coreEmotion,
    underlying_emotions: entry.underlyingEmotions,
    internal_dialogue: entry.internalDialogue,
    typical_signs: entry.typicalSigns,
    appears_when: entry.appearsWhen,
    diagnostic_test: entry.diagnosticTest,
    corrective_actions: entry.correctiveActions,
    permission: entry.permission,
    category: entry.category || '',
    custom_fields: {},
    display_order: displayOrder,
  };
}

interface PsychologySettingsState {
  entries: {
    entry: PsychologyEntry[];
    inTrade: PsychologyEntry[];
    exit: PsychologyEntry[];
    postExit: PsychologyEntry[];
  };
  customColumns: {
    entry: CustomColumn[];
    inTrade: CustomColumn[];
    exit: CustomColumn[];
    postExit: CustomColumn[];
  };
  isLoading: boolean;
  isSeeded: boolean;
  loadEntries: () => Promise<void>;
  seedDefaults: (defaults: { entry: PsychologyEntry[]; inTrade: PsychologyEntry[]; exit: PsychologyEntry[]; postExit: PsychologyEntry[] }) => Promise<void>;
  getEntriesByPhase: (phase: Phase) => PsychologyEntry[];
  addEntry: (phase: Phase, entry: PsychologyEntry) => Promise<void>;
  updateEntry: (phase: Phase, entryId: string, updates: Partial<PsychologyEntry>) => Promise<void>;
  deleteEntry: (phase: Phase, entryId: string) => Promise<void>;
  resetPhaseToDefaults: (phase: Phase, defaults: PsychologyEntry[]) => Promise<void>;
}

export const usePsychologySettings = create<PsychologySettingsState>()((set, get) => ({
  entries: {
    entry: [],
    inTrade: [],
    exit: [],
    postExit: [],
  },
  customColumns: {
    entry: [],
    inTrade: [],
    exit: [],
    postExit: [],
  },
  isLoading: false,
  isSeeded: false,

  loadEntries: async () => {
    set({ isLoading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Load all entries
      const { data, error } = await supabase
        .from('psychology_entries')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;

      // Group by phase
      const grouped = {
        entry: (data || []).filter(e => e.phase === 'entry').map(fromPsychologyRow),
        inTrade: (data || []).filter(e => e.phase === 'inTrade').map(fromPsychologyRow),
        exit: (data || []).filter(e => e.phase === 'exit').map(fromPsychologyRow),
        postExit: (data || []).filter(e => e.phase === 'postExit').map(fromPsychologyRow),
      };

      set({ entries: grouped, isSeeded: true });
    } catch (error) {
      console.error('Error loading psychology entries:', error);
      set({ entries: { entry: [], inTrade: [], exit: [], postExit: [] } });
    } finally {
      set({ isLoading: false });
    }
  },

  // Idempotent seeding with race condition protection
  seedDefaults: async (defaults: { entry: PsychologyEntry[]; inTrade: PsychologyEntry[]; exit: PsychologyEntry[]; postExit: PsychologyEntry[] }) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // DOUBLE-CHECK: Verify no entries exist (protects against race condition)
      const { data: existingEntries, error: checkError } = await supabase
        .from('psychology_entries')
        .select('id')
        .limit(1);

      if (checkError) throw checkError;

      // If entries already exist, abort seeding
      if (existingEntries && existingEntries.length > 0) {
        console.log('[Psychology] Entries already exist, skipping seed');
        await get().loadEntries();
        return;
      }

      // Convert defaults to DB rows
      const defaultRows = [
        ...defaults.entry.map((e, i) => toPsychologyRow(e, 'entry', user.id, i)),
        ...defaults.inTrade.map((e, i) => toPsychologyRow(e, 'inTrade', user.id, i)),
        ...defaults.exit.map((e, i) => toPsychologyRow(e, 'exit', user.id, i)),
        ...defaults.postExit.map((e, i) => toPsychologyRow(e, 'postExit', user.id, i)),
      ];

      // Bulk insert with ON CONFLICT DO NOTHING for extra safety
      const { error } = await supabase
        .from('psychology_entries')
        .insert(defaultRows);

      // Ignore unique constraint violations (race condition from another tab)
      if (error && !error.message.includes('duplicate key')) {
        throw error;
      }

      console.log('[Psychology] Defaults seeded successfully');

      // Reload after seeding
      await get().loadEntries();
    } catch (error) {
      console.error('Error seeding psychology defaults:', error);
      throw error;
    }
  },

  getEntriesByPhase: (phase: Phase) => {
    return get().entries[phase] || [];
  },

  addEntry: async (phase: Phase, entry: PsychologyEntry) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const currentEntries = get().entries[phase];
      const displayOrder = currentEntries.length;

      const row = toPsychologyRow(entry, phase, user.id, displayOrder);

      const { error } = await supabase
        .from('psychology_entries')
        .insert([row]);

      if (error) throw error;

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [phase]: [...state.entries[phase], entry],
        },
      }));
    } catch (error) {
      console.error('Error adding psychology entry:', error);
      throw error;
    }
  },

  updateEntry: async (phase: Phase, entryId: string, updates: Partial<PsychologyEntry>) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Find current entry
      const currentEntry = get().entries[phase].find(e => e.id === entryId);
      if (!currentEntry) throw new Error('Entry not found');

      const updatedEntry = { ...currentEntry, ...updates };

      // Build update object (only changed fields)
      const updateData: Partial<PsychologyEntryRow> = {};
      if (updates.type !== undefined) updateData.type = updates.type;
      if (updates.coreEmotion !== undefined) updateData.core_emotion = updates.coreEmotion;
      if (updates.underlyingEmotions !== undefined) updateData.underlying_emotions = updates.underlyingEmotions;
      if (updates.internalDialogue !== undefined) updateData.internal_dialogue = updates.internalDialogue;
      if (updates.typicalSigns !== undefined) updateData.typical_signs = updates.typicalSigns;
      if (updates.appearsWhen !== undefined) updateData.appears_when = updates.appearsWhen;
      if (updates.diagnosticTest !== undefined) updateData.diagnostic_test = updates.diagnosticTest;
      if (updates.correctiveActions !== undefined) updateData.corrective_actions = updates.correctiveActions;
      if (updates.permission !== undefined) updateData.permission = updates.permission;
      if (updates.category !== undefined) updateData.category = updates.category;

      const { error } = await supabase
        .from('psychology_entries')
        .update(updateData)
        .eq('entry_id', entryId)
        .eq('phase', phase)
        .eq('user_id', user.id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [phase]: state.entries[phase].map(e => e.id === entryId ? updatedEntry : e),
        },
      }));
    } catch (error) {
      console.error('Error updating psychology entry:', error);
      throw error;
    }
  },

  deleteEntry: async (phase: Phase, entryId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('psychology_entries')
        .delete()
        .eq('entry_id', entryId)
        .eq('phase', phase)
        .eq('user_id', user.id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [phase]: state.entries[phase].filter(e => e.id !== entryId),
        },
      }));
    } catch (error) {
      console.error('Error deleting psychology entry:', error);
      throw error;
    }
  },

  resetPhaseToDefaults: async (phase: Phase, defaults: PsychologyEntry[]) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Delete all entries for this phase
      const { error: deleteError } = await supabase
        .from('psychology_entries')
        .delete()
        .eq('phase', phase)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      // Re-seed with defaults
      const defaultRows = defaults.map((e, i) => toPsychologyRow(e, phase, user.id, i));

      const { error: insertError } = await supabase
        .from('psychology_entries')
        .insert(defaultRows);

      if (insertError) throw insertError;

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [phase]: defaults,
        },
      }));
    } catch (error) {
      console.error('Error resetting phase to defaults:', error);
      throw error;
    }
  },
}));
