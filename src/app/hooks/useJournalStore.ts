import { create } from 'zustand';
import { supabase } from '../lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface JournalEntry {
  id: string;
  dayId: string;
  entryTime: string; // "HH:mm"
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalDay {
  id: string;
  journalDate: string; // "YYYY-MM-DD"
  summary: string;
  entries: JournalEntry[];
}

interface JournalStore {
  days: Record<string, JournalDay>; // keyed by journalDate
  isLoading: boolean;

  loadMonth: (year: number, month: number) => Promise<void>;
  loadDay: (date: string) => Promise<void>;
  getDay: (date: string) => JournalDay | undefined;
  getEntryCount: (date: string) => number;

  createEntry: (
    date: string,
    entryTime: string,
    title: string,
    content: string,
  ) => Promise<void>;

  updateEntry: (
    entryId: string,
    date: string,
    updates: { entryTime?: string; title?: string; content?: string },
  ) => Promise<void>;

  deleteEntry: (entryId: string, date: string) => Promise<void>;
}

// ─── DB → JS mappers ─────────────────────────────────────────────────────────

function toEntryTime(dbTime: string): string {
  // Postgres TIME comes back as "HH:mm:ss" — normalise to "HH:mm"
  return dbTime ? dbTime.slice(0, 5) : '00:00';
}

function mapEntry(row: Record<string, unknown>): JournalEntry {
  return {
    id: row.id as string,
    dayId: row.day_id as string,
    entryTime: toEntryTime(row.entry_time as string),
    title: (row.title as string) || '',
    content: (row.content as string) || '',
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapDay(row: Record<string, unknown>, entries: JournalEntry[]): JournalDay {
  return {
    id: row.id as string,
    journalDate: row.journal_date as string,
    summary: (row.day_summary as string) || '',
    entries,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useJournalStore = create<JournalStore>()((set, get) => ({
  days: {},
  isLoading: false,

  // ── loadMonth ─────────────────────────────────────────────────────────────
  // Fetches all days + entries for the given calendar month. Used by the
  // calendar page to populate dot indicators.
  loadMonth: async (year: number, month: number) => {
    set({ isLoading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      const user = session.user;

      const pad = (n: number) => String(n).padStart(2, '0');
      const startDate = `${year}-${pad(month + 1)}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const endDate = `${year}-${pad(month + 1)}-${pad(lastDay)}`;

      // Fetch all days for the month
      const { data: dayRows, error: daysError } = await supabase
        .from('daily_journal_days')
        .select('*')
        .eq('user_id', user.id)
        .gte('journal_date', startDate)
        .lte('journal_date', endDate);

      if (daysError) {
        console.error('[Journal] loadMonth days error:', daysError);
        return;
      }

      if (!dayRows || dayRows.length === 0) {
        // No days this month — clear any stale data for this range
        set((state) => {
          const updated = { ...state.days };
          Object.keys(updated).forEach((d) => {
            if (d >= startDate && d <= endDate) delete updated[d];
          });
          return { days: updated };
        });
        return;
      }

      const dayIds = dayRows.map((d: Record<string, unknown>) => d.id as string);

      // Fetch all entries for those days
      const { data: entryRows, error: entriesError } = await supabase
        .from('daily_journal_entries')
        .select('*')
        .in('day_id', dayIds)
        .order('entry_time', { ascending: true });

      if (entriesError) {
        console.error('[Journal] loadMonth entries error:', entriesError);
      }

      const allEntries = (entryRows || []).map(mapEntry);

      // Build days map
      const updatedDays: Record<string, JournalDay> = {};
      for (const row of dayRows) {
        const dayEntries = allEntries.filter((e) => e.dayId === (row as Record<string, unknown>).id);
        const day = mapDay(row as Record<string, unknown>, dayEntries);
        updatedDays[day.journalDate] = day;
      }

      set((state) => ({
        days: { ...state.days, ...updatedDays },
      }));
    } catch (err) {
      console.error('[Journal] loadMonth error:', err);
    } finally {
      set({ isLoading: false });
    }
  },

  // ── loadDay ───────────────────────────────────────────────────────────────
  // Fetches a single day and its entries. Does NOT auto-create the day row —
  // that happens lazily inside createEntry.
  loadDay: async (date: string) => {
    set({ isLoading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      const user = session.user;

      const { data: dayRow, error: dayError } = await supabase
        .from('daily_journal_days')
        .select('*')
        .eq('user_id', user.id)
        .eq('journal_date', date)
        .maybeSingle();

      if (dayError) {
        console.error('[Journal] loadDay error:', dayError);
        return;
      }

      if (!dayRow) {
        // No day record yet — ensure we have an empty placeholder in state
        set((state) => ({
          days: {
            ...state.days,
            [date]: state.days[date] ?? { id: '', journalDate: date, summary: '', entries: [] },
          },
        }));
        return;
      }

      const { data: entryRows, error: entriesError } = await supabase
        .from('daily_journal_entries')
        .select('*')
        .eq('day_id', (dayRow as Record<string, unknown>).id)
        .order('entry_time', { ascending: true });

      if (entriesError) {
        console.error('[Journal] loadDay entries error:', entriesError);
      }

      const entries = (entryRows || []).map(mapEntry);
      const day = mapDay(dayRow as Record<string, unknown>, entries);

      set((state) => ({
        days: { ...state.days, [date]: day },
      }));
    } catch (err) {
      console.error('[Journal] loadDay error:', err);
    } finally {
      set({ isLoading: false });
    }
  },

  // ── getDay ────────────────────────────────────────────────────────────────
  getDay: (date: string) => get().days[date],

  // ── getEntryCount ─────────────────────────────────────────────────────────
  getEntryCount: (date: string) => get().days[date]?.entries.length ?? 0,

  // ── createEntry ───────────────────────────────────────────────────────────
  // 1. Upsert the day record (get-or-create).
  // 2. Insert a new entry row.
  // 3. Update local state.
  createEntry: async (
    date: string,
    entryTime: string,
    title: string,
    content: string,
  ) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Get or create the day record
    const { data: dayRow, error: dayError } = await supabase
      .from('daily_journal_days')
      .upsert(
        { user_id: user.id, journal_date: date, day_summary: '' },
        { onConflict: 'user_id,journal_date' },
      )
      .select()
      .single();

    if (dayError || !dayRow) {
      console.error('[Journal] createEntry — day upsert error:', dayError);
      throw dayError ?? new Error('Failed to create day record');
    }

    const dayId = (dayRow as Record<string, unknown>).id as string;

    // Insert the entry
    const { data: entryRow, error: entryError } = await supabase
      .from('daily_journal_entries')
      .insert({
        day_id: dayId,
        user_id: user.id,
        entry_time: entryTime,
        title: title || null,
        content,
      })
      .select()
      .single();

    if (entryError || !entryRow) {
      console.error('[Journal] createEntry — insert error:', entryError);
      throw entryError ?? new Error('Failed to create entry');
    }

    const newEntry = mapEntry(entryRow as Record<string, unknown>);

    set((state) => {
      const existing = state.days[date];
      const day: JournalDay = existing?.id
        ? existing
        : mapDay(dayRow as Record<string, unknown>, []);

      const entries = [...day.entries, newEntry].sort((a, b) =>
        a.entryTime.localeCompare(b.entryTime),
      );

      return {
        days: {
          ...state.days,
          [date]: { ...day, id: dayId, entries },
        },
      };
    });
  },

  // ── updateEntry ───────────────────────────────────────────────────────────
  updateEntry: async (
    entryId: string,
    date: string,
    updates: { entryTime?: string; title?: string; content?: string },
  ) => {
    const dbUpdates: Record<string, unknown> = {};
    if (updates.entryTime !== undefined) dbUpdates.entry_time = updates.entryTime;
    if (updates.title !== undefined) dbUpdates.title = updates.title || null;
    if (updates.content !== undefined) dbUpdates.content = updates.content;

    const { data: updatedRow, error } = await supabase
      .from('daily_journal_entries')
      .update(dbUpdates)
      .eq('id', entryId)
      .select()
      .single();

    if (error) {
      console.error('[Journal] updateEntry error:', error);
      throw error;
    }

    const updatedEntry = mapEntry(updatedRow as Record<string, unknown>);

    set((state) => {
      const day = state.days[date];
      if (!day) return state;
      const entries = day.entries
        .map((e) => (e.id === entryId ? updatedEntry : e))
        .sort((a, b) => a.entryTime.localeCompare(b.entryTime));
      return { days: { ...state.days, [date]: { ...day, entries } } };
    });
  },

  // ── deleteEntry ───────────────────────────────────────────────────────────
  deleteEntry: async (entryId: string, date: string) => {
    const { error } = await supabase
      .from('daily_journal_entries')
      .delete()
      .eq('id', entryId);

    if (error) {
      console.error('[Journal] deleteEntry error:', error);
      throw error;
    }

    set((state) => {
      const day = state.days[date];
      if (!day) return state;
      return {
        days: {
          ...state.days,
          [date]: { ...day, entries: day.entries.filter((e) => e.id !== entryId) },
        },
      };
    });
  },
}));
