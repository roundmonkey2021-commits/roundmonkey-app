import { create } from 'zustand';
import { supabase } from '../lib/supabase';

interface ReflectionStore {
  reflections: Record<string, string>;
  load: () => Promise<void>;
  save: (date: string, text: string) => Promise<void>;
}

export const useRoutineReflections = create<ReflectionStore>()((set) => ({
  reflections: {},

  load: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;
    const user = session.user;

    const { data, error } = await supabase
      .from('routine_day_reflections')
      .select('reflection_date, text')
      .eq('user_id', user.id);

    if (error) {
      console.error('[Reflections] load error:', error);
      return;
    }

    const reflections: Record<string, string> = {};
    for (const row of data ?? []) {
      reflections[row.reflection_date] = row.text;
    }
    set({ reflections });
  },

  save: async (date: string, text: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from('routine_day_reflections')
      .upsert(
        { user_id: user.id, reflection_date: date, text: text.trim(), updated_at: new Date().toISOString() },
        { onConflict: 'user_id,reflection_date' },
      );

    if (error) {
      console.error('[Reflections] save error:', error);
      return;
    }

    set((state) => ({
      reflections: { ...state.reflections, [date]: text.trim() },
    }));
  },
}));
