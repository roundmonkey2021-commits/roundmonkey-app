import { create } from 'zustand';
import { supabase } from '../lib/supabase';

export interface TodoItem {
  id: string;
  text: string;
  isCompleted: boolean;
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD format
  journalText: string;
  todoList: TodoItem[];
}

interface DailyJournalState {
  entries: { [date: string]: JournalEntry };
  isLoading: boolean;
  loadEntries: () => Promise<void>;
  saveEntries: () => Promise<void>;
  getEntry: (date: string) => JournalEntry | undefined;
  saveEntry: (date: string, journalText: string, todoList: TodoItem[]) => void;
  addTodoItem: (date: string, text: string) => void;
  toggleTodoItem: (date: string, todoId: string) => void;
  deleteTodoItem: (date: string, todoId: string) => void;
  updateTodoText: (date: string, todoId: string, text: string) => void;
  getDatesWithEntries: () => string[];
  getDatesWithTodos: () => string[];
}

// Database row types
interface JournalEntryRow {
  id: string;
  user_id: string;
  entry_date: string;
  journal_text: string | null;
  created_at: string;
  updated_at: string;
}

interface JournalTodoRow {
  id: string;
  journal_entry_id: string;
  user_id: string;
  text: string;
  is_completed: boolean;
  created_at: string;
  updated_at: string;
}

export const useDailyJournal = create<DailyJournalState>()((set, get) => ({
  entries: {},
  isLoading: false,

  loadEntries: async () => {
    set({ isLoading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Load all journal entries
      const { data: entriesData, error: entriesError } = await supabase
        .from('journal_entries')
        .select('*')
        .order('entry_date', { ascending: false });

      if (entriesError) throw entriesError;

      // Load all todos
      const { data: todosData, error: todosError } = await supabase
        .from('journal_todos')
        .select('*');

      if (todosError) throw todosError;

      // Transform to frontend format
      const entries: { [date: string]: JournalEntry } = {};

      (entriesData || []).forEach((row: JournalEntryRow) => {
        const date = row.entry_date;

        // Find todos for this entry
        const todoList: TodoItem[] = (todosData || [])
          .filter((t: JournalTodoRow) => t.journal_entry_id === row.id)
          .map((t: JournalTodoRow) => ({
            id: t.id,
            text: t.text,
            isCompleted: t.is_completed,
          }));

        entries[date] = {
          date,
          journalText: row.journal_text || '',
          todoList,
        };
      });

      set({ entries });
    } catch (error) {
      console.error('Error loading journal entries:', error);
      set({ entries: {} });
    } finally {
      set({ isLoading: false });
    }
  },

  saveEntries: async () => {
    // This method is now deprecated in favor of saveEntry
    // Kept for backward compatibility but does nothing
    console.warn('saveEntries() is deprecated. Individual saves are handled automatically.');
  },

  getEntry: (date: string) => {
    return get().entries[date];
  },

  saveEntry: async (date: string, journalText: string, todoList: TodoItem[]) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Upsert journal entry
      const { data: entryData, error: entryError } = await supabase
        .from('journal_entries')
        .upsert({
          user_id: user.id,
          entry_date: date,
          journal_text: journalText,
        }, {
          onConflict: 'user_id,entry_date'
        })
        .select()
        .single();

      if (entryError) throw entryError;

      // Get existing todos for this entry
      const { data: existingTodos, error: getTodosError } = await supabase
        .from('journal_todos')
        .select('id')
        .eq('journal_entry_id', entryData.id);

      if (getTodosError) throw getTodosError;

      // Delete todos that are no longer in todoList
      const todoIdsToKeep = todoList.map(t => t.id);
      const todoIdsToDelete = (existingTodos || [])
        .map((t: any) => t.id)
        .filter(id => !todoIdsToKeep.includes(id));

      if (todoIdsToDelete.length > 0) {
        const { error: deleteError } = await supabase
          .from('journal_todos')
          .delete()
          .in('id', todoIdsToDelete);

        if (deleteError) throw deleteError;
      }

      // Upsert all current todos
      if (todoList.length > 0) {
        const todoRows = todoList.map(todo => ({
          id: todo.id,
          journal_entry_id: entryData.id,
          user_id: user.id,
          text: todo.text,
          is_completed: todo.isCompleted,
        }));

        const { error: todosError } = await supabase
          .from('journal_todos')
          .upsert(todoRows);

        if (todosError) throw todosError;
      }

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [date]: {
            date,
            journalText,
            todoList,
          },
        },
      }));
    } catch (error) {
      console.error('Error saving journal entry:', error);
      throw error;
    }
  },

  addTodoItem: async (date: string, text: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const entry = get().entries[date];
      const newTodo: TodoItem = {
        id: `todo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        text,
        isCompleted: false,
      };

      // Ensure journal entry exists
      const { data: entryData, error: entryError } = await supabase
        .from('journal_entries')
        .upsert({
          user_id: user.id,
          entry_date: date,
          journal_text: entry?.journalText || '',
        }, {
          onConflict: 'user_id,entry_date'
        })
        .select()
        .single();

      if (entryError) throw entryError;

      // Insert new todo
      const { error: todoError } = await supabase
        .from('journal_todos')
        .insert({
          id: newTodo.id,
          journal_entry_id: entryData.id,
          user_id: user.id,
          text: newTodo.text,
          is_completed: newTodo.isCompleted,
        });

      if (todoError) throw todoError;

      // Update local state
      set((state) => ({
        entries: {
          ...state.entries,
          [date]: {
            date,
            journalText: entry?.journalText || '',
            todoList: [...(entry?.todoList || []), newTodo],
          },
        },
      }));
    } catch (error) {
      console.error('Error adding todo item:', error);
      throw error;
    }
  },

  toggleTodoItem: async (date: string, todoId: string) => {
    try {
      const entry = get().entries[date];
      if (!entry) return;

      const todo = entry.todoList.find(t => t.id === todoId);
      if (!todo) return;

      const newIsCompleted = !todo.isCompleted;

      // Update in database
      const { error } = await supabase
        .from('journal_todos')
        .update({ is_completed: newIsCompleted })
        .eq('id', todoId);

      if (error) throw error;

      // Update local state
      const updatedTodos = entry.todoList.map((t) =>
        t.id === todoId ? { ...t, isCompleted: newIsCompleted } : t
      );

      set((state) => ({
        entries: {
          ...state.entries,
          [date]: {
            ...entry,
            todoList: updatedTodos,
          },
        },
      }));
    } catch (error) {
      console.error('Error toggling todo item:', error);
      throw error;
    }
  },

  deleteTodoItem: async (date: string, todoId: string) => {
    try {
      const entry = get().entries[date];
      if (!entry) return;

      // Delete from database
      const { error } = await supabase
        .from('journal_todos')
        .delete()
        .eq('id', todoId);

      if (error) throw error;

      // Update local state
      const updatedTodos = entry.todoList.filter((todo) => todo.id !== todoId);

      set((state) => ({
        entries: {
          ...state.entries,
          [date]: {
            ...entry,
            todoList: updatedTodos,
          },
        },
      }));
    } catch (error) {
      console.error('Error deleting todo item:', error);
      throw error;
    }
  },

  updateTodoText: async (date: string, todoId: string, text: string) => {
    try {
      const entry = get().entries[date];
      if (!entry) return;

      // Update in database
      const { error } = await supabase
        .from('journal_todos')
        .update({ text })
        .eq('id', todoId);

      if (error) throw error;

      // Update local state
      const updatedTodos = entry.todoList.map((todo) =>
        todo.id === todoId ? { ...todo, text } : todo
      );

      set((state) => ({
        entries: {
          ...state.entries,
          [date]: {
            ...entry,
            todoList: updatedTodos,
          },
        },
      }));
    } catch (error) {
      console.error('Error updating todo text:', error);
      throw error;
    }
  },

  getDatesWithEntries: () => {
    const entries = get().entries;
    return Object.keys(entries).filter((date) => entries[date].journalText.trim() !== '');
  },

  getDatesWithTodos: () => {
    const entries = get().entries;
    return Object.keys(entries).filter((date) => entries[date].todoList.length > 0);
  },
}));
