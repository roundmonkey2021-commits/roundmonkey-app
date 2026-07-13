import { create } from "zustand";
import { supabase } from "../lib/supabase";

export interface RoutineCompletion {
  status: "done" | "partial" | "not-done";
  reason?: string;
  notes?: string;
}

export interface Routine {
  id: string;
  block: string;

  // Legacy (temporary)
  timeSlot: string;

  // New scheduling model
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;

  intent: string;

  effectiveFrom: string;
  effectiveTo: string | null;

  completedDates?: Record<string, RoutineCompletion>;
  createdAt?: string;
}

// Database row types (snake_case)
interface RoutineRow {
  id: string;
  user_id: string;
  block: string;

  time_slot: string;

  start_time: string | null;
  end_time: string | null;
  duration_minutes: number | null;

  intent: string;

  effective_from: string;
  effective_to: string | null;

  created_at: string;
  updated_at: string;
}

interface CompletionRow {
  id: string;
  routine_id: string;
  user_id: string;
  date: string;
  status: "done" | "partial" | "not-done";
  reason?: string;
  notes?: string;
  created_at: string;
}

interface RoutinesState {
  routines: Routine[];
  isLoading: boolean;
  loadRoutines: () => Promise<void>;
  addRoutine: (
    block: string,
    startDate: string,
    startTime: string,
    endTime: string,
    intent: string,
  ) => Promise<void>;
  updateRoutine: (
    id: string,
    block: string,
    startDate: string,
    startTime: string,
    endTime: string,
    intent: string,
  ) => Promise<void>;
  archiveRoutine: (id: string) => Promise<void>;
  restoreRoutine: (
    id: string,
    block: string,
    startDate: string,
    startTime: string,
    endTime: string,
    intent: string,
  ) => Promise<void>;
  toggleRoutineDay: (
    routineId: string,
    date: string,
  ) => Promise<void>;
  setRoutineStatus: (
    routineId: string,
    date: string,
    status: "done" | "partial" | "not-done" | null,
    reason?: string,
    notes?: string,
  ) => Promise<void>;
  clearAllRoutines: () => Promise<void>;
  deduplicateRoutines: () => Promise<void>;
}
function calculateDuration(
  startTime: string,
  endTime: string,
): number {
  const [startHour, startMinute] = startTime
    .split(":")
    .map(Number);

  const [endHour, endMinute] = endTime.split(":").map(Number);

  const start = startHour * 60 + startMinute;

  const end = endHour * 60 + endMinute;

  return Math.max(0, end - start);
}
export const useRoutines = create<RoutinesState>()(
  (set, get) => ({
    routines: [],
    isLoading: false,

    loadRoutines: async () => {
      set({ isLoading: true });
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user)
          throw new Error("Not authenticated");
        const user = session.user;

        const { data: routinesData, error: routinesError } =
          await supabase
            .from("routines")
            .select("*")
            .order("created_at", { ascending: true });

        if (routinesError) throw routinesError;

        const {
          data: completionsData,
          error: completionsError,
        } = await supabase
          .from("routine_completions")
          .select("*");

        if (completionsError) throw completionsError;

        const routines: Routine[] = (routinesData || []).map(
          (row: RoutineRow) => {
            const completedDates: Record<
              string,
              RoutineCompletion
            > = {};

            (completionsData || [])
              .filter(
                (c: CompletionRow) => c.routine_id === row.id,
              )
              .forEach((c: CompletionRow) => {
                completedDates[c.date] = {
                  status: c.status,
                  reason: c.reason ?? undefined,
                  notes: c.notes ?? undefined,
                };
              });

            return {
              id: row.id,
              block: row.block,

              // Legacy
              timeSlot: row.time_slot,

              // New scheduling
              startTime: row.start_time,
              endTime: row.end_time,
              durationMinutes: row.duration_minutes,

              intent: row.intent,
              completedDates,
              createdAt: row.created_at,
              effectiveFrom: row.effective_from,
              effectiveTo: row.effective_to,
            };
          },
        );

        set({ routines });
      } catch (error) {
        console.error("Error loading routines:", error);
        set({ routines: [] });
      } finally {
        set({ isLoading: false });
      }
    },

    addRoutine: async (
      block: string,
      startDate: string,
      startTime: string,
      endTime: string,
      intent: string,
    ) => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const { routines } = get();
        const exists = routines.some(
          (routine) =>
            routine.effectiveTo === null &&
            routine.block.toLowerCase() === block.toLowerCase(),
        );
        if (exists) {
          console.warn(
            "An active routine with this block name already exists",
          );
          return;
        }
        const timeSlot = `${startTime} - ${endTime}`;
        const durationMinutes = calculateDuration(
          startTime,
          endTime,
        );
        const newRoutineId = `routine-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        const { error } = await supabase
          .from("routines")
          .insert([
            {
              id: newRoutineId,
              user_id: user.id,

              block,

              // Legacy (temporary)
              time_slot: timeSlot,

              // New scheduling
              start_time: startTime,
              end_time: endTime,
              duration_minutes: durationMinutes,

              intent,
              effective_from: startDate,
            },
          ]);

        if (error) throw error;

        set((state) => ({
          routines: [
            ...state.routines,
            {
              id: newRoutineId,

              block,

              // Legacy
              timeSlot,

              // New scheduling
              startTime,
              endTime,
              durationMinutes,

              intent,

              completedDates: {},
              createdAt: new Date().toISOString(),
              effectiveFrom: startDate,
              effectiveTo: null,
            },
          ],
        }));
      } catch (error) {
        console.error("Error adding routine:", error);
        throw error;
      }
    },

    updateRoutine: async (
      id: string,
      block: string,
      startDate: string,
      startTime: string,
      endTime: string,
      intent: string,
    ) => {
      try {
        const timeSlot = `${startTime} - ${endTime}`;
        const durationMinutes = calculateDuration(
          startTime,
          endTime,
        );

        const { error } = await supabase
          .from("routines")
          .update({
            block,

            // Legacy
            time_slot: timeSlot,

            // New scheduling
            start_time: startTime,
            end_time: endTime,
            duration_minutes: durationMinutes,

            effective_from: startDate,

            intent,
          })
          .eq("id", id);

        if (error) throw error;

        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id
              ? {
                  ...r,

                  block,

                  // Legacy
                  timeSlot,

                  // New scheduling
                  startTime,
                  endTime,
                  durationMinutes,
                  effectiveFrom: startDate,
                  intent,
                }
              : r,
          ),
        }));
      } catch (error) {
        console.error("Error updating routine:", error);
        throw error;
      }
    },

    archiveRoutine: async (id: string) => {
      try {
        const today = new Date().toISOString().split("T")[0];

        const { error } = await supabase
          .from("routines")
          .update({ effective_to: today })
          .eq("id", id);

        if (error) throw error;

        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id ? { ...r, effectiveTo: today } : r,
          ),
        }));
      } catch (error) {
        console.error("Error archiving routine:", error);
        throw error;
      }
    },

    restoreRoutine: async (
      id: string,
      block: string,
      startDate: string,
      startTime: string,
      endTime: string,
      intent: string,
    ) => {
      try {
        const timeSlot = `${startTime} - ${endTime}`;
        const durationMinutes = calculateDuration(
          startTime,
          endTime,
        );
        const { error } = await supabase
          .from("routines")
          .update({
            block,

            // Legacy
            time_slot: timeSlot,

            // New scheduling
            start_time: startTime,
            end_time: endTime,
            duration_minutes: durationMinutes,

            effective_from: startDate,
            effective_to: null,

            intent,
          })
          .eq("id", id);

        if (error) throw error;

        set((state) => ({
          routines: state.routines.map((r) =>
            r.id === id
              ? {
                  ...r,

                  block,

                  // Legacy
                  timeSlot,

                  // New scheduling
                  startTime,
                  endTime,
                  durationMinutes,

                  effectiveFrom: startDate,
                  effectiveTo: null,

                  intent,
                }
              : r,
          ),
        }));
      } catch (error) {
        console.error("Error restoring routine:", error);
        throw error;
      }
    },

    toggleRoutineDay: async (
      routineId: string,
      date: string,
    ) => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const routine = get().routines.find(
          (r) => r.id === routineId,
        );
        if (!routine) return;

        const current = routine.completedDates[date];
        const currentStatus = current?.status;
        let newStatus: "done" | "partial" | "not-done" | null =
          null;

        if (!currentStatus || currentStatus === "not-done") {
          newStatus = "done";
        } else if (currentStatus === "done") {
          newStatus = "partial";
        } else if (currentStatus === "partial") {
          newStatus = null;
        }

        if (newStatus) {
          const { error } = await supabase
            .from("routine_completions")
            .upsert(
              {
                routine_id: routineId,
                user_id: user.id,
                date,
                status: newStatus,
              },
              { onConflict: "routine_id,date" },
            );
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from("routine_completions")
            .delete()
            .eq("routine_id", routineId)
            .eq("date", date);
          if (error) throw error;
        }

        set((state) => ({
          routines: state.routines.map((r) => {
            if (r.id !== routineId) return r;
            const next = { ...r.completedDates };
            if (newStatus) {
              next[date] = { status: newStatus };
            } else {
              delete next[date];
            }
            return { ...r, completedDates: next };
          }),
        }));
      } catch (error) {
        console.error("Error toggling routine day:", error);
        throw error;
      }
    },

    setRoutineStatus: async (
      routineId: string,
      date: string,
      status: "done" | "partial" | "not-done" | null,
      reason?: string,
      notes?: string,
    ) => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        if (status) {
          const { error } = await supabase
            .from("routine_completions")
            .upsert(
              {
                routine_id: routineId,
                user_id: user.id,
                date,
                status,
                reason: reason ?? null,
                notes: notes ?? null,
              },
              { onConflict: "routine_id,date" },
            );
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from("routine_completions")
            .delete()
            .eq("routine_id", routineId)
            .eq("date", date);
          if (error) throw error;
        }

        set((state) => ({
          routines: state.routines.map((r) => {
            if (r.id !== routineId) return r;
            const next = { ...r.completedDates };
            if (status) {
              next[date] = { status, reason, notes };
            } else {
              delete next[date];
            }
            return { ...r, completedDates: next };
          }),
        }));
      } catch (error) {
        console.error("Error setting routine status:", error);
        throw error;
      }
    },

    clearAllRoutines: async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");
        const { error } = await supabase
          .from("routines")
          .delete()
          .eq("user_id", user.id);
        if (error) throw error;
        set({ routines: [] });
      } catch (error) {
        console.error("Error clearing routines:", error);
        throw error;
      }
    },

    deduplicateRoutines: async () => {
      try {
        const { routines } = get();
        const seen = new Map<string, Routine>();
        const toDelete: string[] = [];

        routines.forEach((routine) => {
          const key = routine.block.toLowerCase();
          if (!seen.has(key)) {
            seen.set(key, routine);
          } else {
            toDelete.push(routine.id);
          }
        });

        if (toDelete.length > 0) {
          const { error } = await supabase
            .from("routines")
            .delete()
            .in("id", toDelete);
          if (error) throw error;
        }

        set({ routines: Array.from(seen.values()) });
      } catch (error) {
        console.error("Error deduplicating routines:", error);
        throw error;
      }
    },
  }),
);