import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface Routine {
  id: string;
  block: string;
  timeSlot: string;
  intent: string;
  completedDates: { [date: string]: 'done' | 'partial' | 'not-done' };
  createdAt: string;
}

// Database row types (snake_case)
interface RoutineRow {
  id: string;
  user_id: string;
  block: string;
  time_slot: string;
  intent: string;
  created_at: string;
  updated_at: string;
}

interface CompletionRow {
  id: string;
  routine_id: string;
  user_id: string;
  date: string;
  status: 'done' | 'partial' | 'not-done';
  created_at: string;
}

interface RoutinesState {
  routines: Routine[];
  isLoading: boolean;
  loadRoutines: () => Promise<void>;
  addRoutine: (block: string, timeSlot: string, intent: string) => Promise<void>;
  updateRoutine: (id: string, block: string, timeSlot: string, intent: string) => Promise<void>;
  deleteRoutine: (id: string) => Promise<void>;
  toggleRoutineDay: (routineId: string, date: string) => Promise<void>;
  setRoutineStatus: (routineId: string, date: string, status: 'done' | 'partial' | 'not-done' | null) => Promise<void>;
  clearAllRoutines: () => Promise<void>;
  deduplicateRoutines: () => Promise<void>;
}

export const useRoutines = create<RoutinesState>()((set, get) => ({
  routines: [],
  isLoading: false,

  loadRoutines: async () => {
    set({ isLoading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Load routines
      const { data: routinesData, error: routinesError } = await supabase
        .from('routines')
        .select('*')
        .order('created_at', { ascending: true });

      if (routinesError) throw routinesError;

      // Load all completions
      const { data: completionsData, error: completionsError } = await supabase
        .from('routine_completions')
        .select('*');

      if (completionsError) throw completionsError;

      // Transform to frontend format
      const routines: Routine[] = (routinesData || []).map((row: RoutineRow) => {
        // Build completedDates object from completions
        const completedDates: { [date: string]: 'done' | 'partial' | 'not-done' } = {};

        (completionsData || [])
          .filter((c: CompletionRow) => c.routine_id === row.id)
          .forEach((c: CompletionRow) => {
            completedDates[c.date] = c.status;
          });

        return {
          id: row.id,
          block: row.block,
          timeSlot: row.time_slot,
          intent: row.intent,
          completedDates,
          createdAt: row.created_at,
        };
      });

      set({ routines });
    } catch (error) {
      console.error('Error loading routines:', error);
      set({ routines: [] });
    } finally {
      set({ isLoading: false });
    }
  },

  addRoutine: async (block: string, timeSlot: string, intent: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Check for duplicates
      const { routines } = get();
      const exists = routines.some(
        (routine) => routine.block.toLowerCase() === block.toLowerCase()
      );

      if (exists) {
        console.warn('Routine with this block already exists');
        return;
      }

      const newRoutineId = `routine-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Insert into database
      const { error } = await supabase
        .from('routines')
        .insert([{
          id: newRoutineId,
          user_id: user.id,
          block,
          time_slot: timeSlot,
          intent,
        }]);

      if (error) throw error;

      // Update local state
      const newRoutine: Routine = {
        id: newRoutineId,
        block,
        timeSlot,
        intent,
        completedDates: {},
        createdAt: new Date().toISOString(),
      };

      set((state) => ({
        routines: [...state.routines, newRoutine],
      }));
    } catch (error) {
      console.error('Error adding routine:', error);
      throw error;
    }
  },

  updateRoutine: async (id: string, block: string, timeSlot: string, intent: string) => {
    try {
      const { error } = await supabase
        .from('routines')
        .update({
          block,
          time_slot: timeSlot,
          intent,
        })
        .eq('id', id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        routines: state.routines.map((routine) =>
          routine.id === id
            ? { ...routine, block, timeSlot, intent }
            : routine
        ),
      }));
    } catch (error) {
      console.error('Error updating routine:', error);
      throw error;
    }
  },

  deleteRoutine: async (id: string) => {
    try {
      // Delete routine (completions will cascade delete)
      const { error } = await supabase
        .from('routines')
        .delete()
        .eq('id', id);

      if (error) throw error;

      // Update local state
      set((state) => ({
        routines: state.routines.filter((r) => r.id !== id),
      }));
    } catch (error) {
      console.error('Error deleting routine:', error);
      throw error;
    }
  },

  toggleRoutineDay: async (routineId: string, date: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const routine = get().routines.find((r) => r.id === routineId);
      if (!routine) return;

      const currentStatus = routine.completedDates[date];
      let newStatus: 'done' | 'partial' | 'not-done' | null = null;

      // Cycle through: not-done → done → partial → (remove/not-done)
      if (!currentStatus || currentStatus === 'not-done') {
        newStatus = 'done';
      } else if (currentStatus === 'done') {
        newStatus = 'partial';
      } else if (currentStatus === 'partial') {
        newStatus = null; // Remove = not-done
      }

      if (newStatus) {
        // Upsert completion
        const { error } = await supabase
          .from('routine_completions')
          .upsert({
            routine_id: routineId,
            user_id: user.id,
            date,
            status: newStatus,
          }, {
            onConflict: 'routine_id,date'
          });

        if (error) throw error;
      } else {
        // Delete completion
        const { error } = await supabase
          .from('routine_completions')
          .delete()
          .eq('routine_id', routineId)
          .eq('date', date);

        if (error) throw error;
      }

      // Update local state
      set((state) => ({
        routines: state.routines.map((routine) => {
          if (routine.id === routineId) {
            const newCompletedDates = { ...routine.completedDates };
            if (newStatus) {
              newCompletedDates[date] = newStatus;
            } else {
              delete newCompletedDates[date];
            }
            return { ...routine, completedDates: newCompletedDates };
          }
          return routine;
        }),
      }));
    } catch (error) {
      console.error('Error toggling routine day:', error);
      throw error;
    }
  },

  setRoutineStatus: async (routineId: string, date: string, status: 'done' | 'partial' | 'not-done' | null) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (status) {
        // Upsert completion
        const { error } = await supabase
          .from('routine_completions')
          .upsert({
            routine_id: routineId,
            user_id: user.id,
            date,
            status,
          }, {
            onConflict: 'routine_id,date'
          });

        if (error) throw error;
      } else {
        // Delete completion
        const { error } = await supabase
          .from('routine_completions')
          .delete()
          .eq('routine_id', routineId)
          .eq('date', date);

        if (error) throw error;
      }

      // Update local state
      set((state) => ({
        routines: state.routines.map((routine) => {
          if (routine.id === routineId) {
            const newCompletedDates = { ...routine.completedDates };
            if (status) {
              newCompletedDates[date] = status;
            } else {
              delete newCompletedDates[date];
            }
            return { ...routine, completedDates: newCompletedDates };
          }
          return routine;
        }),
      }));
    } catch (error) {
      console.error('Error setting routine status:', error);
      throw error;
    }
  },

  clearAllRoutines: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Delete all routines (completions cascade)
      const { error } = await supabase
        .from('routines')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;

      set({ routines: [] });
    } catch (error) {
      console.error('Error clearing routines:', error);
      throw error;
    }
  },

  deduplicateRoutines: async () => {
    try {
      const { routines } = get();
      const seen = new Map<string, Routine>();
      const toKeep: string[] = [];
      const toDelete: string[] = [];

      // Identify duplicates
      routines.forEach((routine) => {
        const key = routine.block.toLowerCase();
        if (!seen.has(key)) {
          seen.set(key, routine);
          toKeep.push(routine.id);
        } else {
          toDelete.push(routine.id);
        }
      });

      // Delete duplicates
      if (toDelete.length > 0) {
        const { error } = await supabase
          .from('routines')
          .delete()
          .in('id', toDelete);

        if (error) throw error;
      }

      // Update local state
      set({ routines: Array.from(seen.values()) });
    } catch (error) {
      console.error('Error deduplicating routines:', error);
      throw error;
    }
  },
}));
