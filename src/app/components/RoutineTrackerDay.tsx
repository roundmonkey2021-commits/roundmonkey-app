import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft, Check, ChevronDown, ChevronUp } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useRoutines, Routine } from "../hooks/useRoutines";
import { useRoutineReflections } from "../hooks/useRoutineReflections";
import { format, addDays, subDays } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

type Status = "done" | "partial" | "not-done";

const statusConfig: Record<
  Status,
  { label: string; active: string; ring: string; dot: string }
> = {
  done: {
    label: "Done",
    active: "bg-emerald-500 text-white border-emerald-500",
    ring: "ring-2 ring-emerald-500/30",
    dot: "bg-emerald-500",
  },
  partial: {
    label: "Partial",
    active: "bg-amber-400 text-white border-amber-400",
    ring: "ring-2 ring-amber-400/30",
    dot: "bg-amber-400",
  },
  "not-done": {
    label: "Not Done",
    active: "bg-red-500 text-white border-red-500",
    ring: "ring-2 ring-red-500/30",
    dot: "bg-red-500",
  },
};
function formatTime(time: string | null) {
  if (!time) return "";
  return time.slice(0, 5);
}
// ─── Routine card ─────────────────────────────────────────────────────────────

interface RoutineCardProps {
  routine: Routine;
  date: string;
  isDark: boolean;
  onDirtyChange: (id: string, dirty: boolean) => void;
}

function RoutineCard({ routine, date, isDark, onDirtyChange }: RoutineCardProps) {
  const setRoutineStatus = useRoutines((s) => s.setRoutineStatus);
  const completion = routine.completedDates[date];

  // Saved state (what's persisted in the store)
  const savedStatus = completion?.status ?? null;
  const savedReason = completion?.reason ?? "";
  const savedNotes = completion?.notes ?? "";

  // Draft state (what the user is editing)
  const [status, setStatus] = useState<Status | null>(savedStatus);
  const [reason, setReason] = useState(savedReason);
  const [notes, setNotes] = useState(savedNotes);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Sync draft ↔ store when external data arrives (initial load)
  const prevSavedStatus = useRef(savedStatus);
  useEffect(() => {
    if (prevSavedStatus.current !== savedStatus) {
      setStatus(savedStatus);
      setReason(savedReason);
      setNotes(savedNotes);
      prevSavedStatus.current = savedStatus;
    }
  }, [savedStatus, savedReason, savedNotes]);

  const hasChanges =
    status !== savedStatus || reason !== savedReason || notes !== savedNotes;

  // Notify parent of dirty state
  useEffect(() => {
    onDirtyChange(routine.id, hasChanges);
  }, [hasChanges, routine.id, onDirtyChange]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await setRoutineStatus(
        routine.id,
        date,
        status,
        reason || undefined,
        notes || undefined,
      );
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save routine status:", err);
    } finally {
      setSaving(false);
    }
  };

  const showReason = status === "partial" || status === "not-done";

  const cardBorder = isDark ? "border-zinc-800" : "border-neutral-200";
  const cardBg = isDark ? "bg-zinc-950" : "bg-white";
  const labelCls = `text-xs font-semibold tracking-widest uppercase ${
    isDark ? "text-zinc-300" : "text-neutral-700"
  }`;
  const textareaCls = `w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed resize-none transition-colors focus:outline-none ${
    isDark
      ? "bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600"
      : "bg-neutral-50 border-neutral-200 text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400"
  }`;

  return (
    <div
      className={`rounded-2xl border transition-opacity ${cardBg} ${cardBorder} ${
        saving ? "opacity-60" : ""
      }`}
    >
      {/* ── Collapsed header (always visible) ── */}
      <button
        className="w-full flex items-center gap-3 px-5 py-4 text-left"
        onClick={() => setIsExpanded((v) => !v)}
      >
        {/* Status dot */}
        <div
          className={`size-2.5 rounded-full flex-shrink-0 ${
            savedStatus ? statusConfig[savedStatus].dot : isDark ? "bg-zinc-700" : "bg-neutral-200"
          }`}
        />

        {/* Block + time slot */}
        <div className="flex-1 min-w-0">
  <span
    className={`text-sm font-semibold ${
      isDark ? "text-white" : "text-neutral-900"
    }`}
  >
    {routine.block}
  </span>

  {routine.startTime && routine.endTime && (
    <span
      className={`ml-2 text-xs ${
        isDark ? "text-zinc-500" : "text-neutral-400"
      }`}
    >
      {formatTime(routine.startTime)} - {formatTime(routine.endTime)}
    </span>
  )}
</div>

        {/* Saved badge (only when not expanded and status exists) */}
        {!isExpanded && savedStatus && (
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              savedStatus === "done"
                ? isDark ? "bg-emerald-900/40 text-emerald-400" : "bg-emerald-50 text-emerald-700"
                : savedStatus === "partial"
                ? isDark ? "bg-amber-900/40 text-amber-400" : "bg-amber-50 text-amber-700"
                : isDark ? "bg-red-900/40 text-red-400" : "bg-red-50 text-red-700"
            }`}
          >
            {statusConfig[savedStatus].label}
          </span>
        )}

        {/* Expand chevron */}
        <div className={`flex-shrink-0 ${isDark ? "text-zinc-600" : "text-neutral-300"}`}>
          {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </div>
      </button>

      {/* ── Expanded body ── */}
      {isExpanded && (
        <div className={`border-t px-5 pb-5 pt-4 ${isDark ? "border-zinc-800" : "border-neutral-100"}`}>
          {/* Intent */}
          {routine.intent && (
            <p className={`text-sm mb-4 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              {routine.intent}
            </p>
          )}

          {/* Status buttons */}
          <div className="flex gap-2 flex-wrap mb-4">
            {(["done", "partial", "not-done"] as Status[]).map((s) => {
              const cfg = statusConfig[s];
              const selected = status === s;
              return (
                <button
                  key={s}
                  onClick={() => setStatus(selected ? null : s)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all min-h-[40px] ${
                    selected
                      ? `${cfg.active} ${cfg.ring}`
                      : isDark
                      ? "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
                      : "border-neutral-200 text-neutral-500 hover:border-neutral-400 hover:text-neutral-700"
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {/* Reason — partial or not-done only */}
          {showReason && (
            <div className="mb-3">
              <label className={`${labelCls} block mb-1.5`}>Reason</label>
              <textarea
                rows={2}
                placeholder="What happened?"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={textareaCls}
              />
            </div>
          )}

          {/* Notes — always */}
          <div className="mb-4">
            <label className={`${labelCls} block mb-1.5`}>Notes</label>
            <textarea
              rows={2}
              placeholder="Any observations or reflections…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={textareaCls}
            />
          </div>

          {/* Save button */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={!hasChanges || saving}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                justSaved
                  ? isDark
                    ? "bg-emerald-900/40 text-emerald-400 border border-emerald-800"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : hasChanges && !saving
                  ? "bg-indigo-600 text-white hover:bg-indigo-500"
                  : isDark
                  ? "bg-zinc-900 text-zinc-600 border border-zinc-800 cursor-not-allowed"
                  : "bg-neutral-100 text-neutral-400 border border-neutral-200 cursor-not-allowed"
              }`}
            >
              {justSaved ? (
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5" />
                  Saved
                </span>
              ) : saving ? (
                "Saving…"
              ) : (
                "Save Changes"
              )}
            </button>

            {hasChanges && !saving && !justSaved && (
              <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>
                Unsaved changes
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function RoutineTrackerDay() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { user, loading, isReady } = useAuth();
  const routines = useRoutines((s) => s.routines);
  const loadRoutines = useRoutines((s) => s.loadRoutines);
  const loadReflections = useRoutineReflections((s) => s.load);
  const saveReflection = useRoutineReflections((s) => s.save);
  const reflections = useRoutineReflections((s) => s.reflections);

  const [isLoaded, setIsLoaded] = useState(false);
  const [dirtyCards, setDirtyCards] = useState<Set<string>>(new Set());

  // Daily reflection
  const savedReflection = reflections[date ?? ""] ?? "";
  const [reflectionText, setReflectionText] = useState(savedReflection);
  const [reflectionSaving, setReflectionSaving] = useState(false);
  const [reflectionJustSaved, setReflectionJustSaved] = useState(false);
  const reflectionDirty = reflectionText !== savedReflection;

  const prevSavedReflection = useRef(savedReflection);
  useEffect(() => {
    if (prevSavedReflection.current !== savedReflection) {
      setReflectionText(savedReflection);
      prevSavedReflection.current = savedReflection;
    }
  }, [savedReflection]);

  const isDirty = dirtyCards.size > 0 || reflectionDirty;

  useEffect(() => {
    async function load() {
      if (!loading && user && isReady) {
        await Promise.all([loadRoutines(), loadReflections()]);
        setIsLoaded(true);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, isReady]);

  // Unsaved changes protection
  const [pendingNav, setPendingNav] = useState<string | null>(null);

  const guardedNavigate = (path: string) => {
    if (isDirty) { setPendingNav(path); return; }
    navigate(path);
  };

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const handleDirtyChange = useCallback((id: string, dirty: boolean) => {
    setDirtyCards((prev) => {
      const next = new Set(prev);
      dirty ? next.add(id) : next.delete(id);
      return next;
    });
  }, []);

  const handleSaveReflection = async () => {
    if (!date) return;
    setReflectionSaving(true);
    try {
      await saveReflection(date, reflectionText);
      setReflectionJustSaved(true);
      setTimeout(() => setReflectionJustSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save reflection:", err);
    } finally {
      setReflectionSaving(false);
    }
  };

  const parsedDate = date ? new Date(date + "T00:00:00") : new Date();
  const dayOfWeek = format(parsedDate, "EEEE");
  const fullDate = format(parsedDate, "d MMMM yyyy");
  const prevDate = format(subDays(parsedDate, 1), "yyyy-MM-dd");
  const nextDate = format(addDays(parsedDate, 1), "yyyy-MM-dd");
  const todayDate = format(new Date(), "yyyy-MM-dd");
  const isToday = date === todayDate;

  // Active routines for this date (respect effective_from / effective_to), sorted by time slot
  const activeRoutinesForDate = routines
    .filter(
      (r) =>
        r.effectiveFrom <= (date ?? "") &&
        (r.effectiveTo === null || r.effectiveTo >= (date ?? "")),
    )
.sort((a, b) =>
  (a.startTime || "").localeCompare(b.startTime || "")
);

  // Completion summary from saved (store) state
  const completionCounts = activeRoutinesForDate.reduce(
    (acc, r) => {
      const s = r.completedDates[date ?? ""]?.status;
      if (s === "done") acc.done++;
      else if (s === "partial") acc.partial++;
      else if (s === "not-done") acc.missed++;
      return acc;
    },
    { done: 0, partial: 0, missed: 0 },
  );
  const totalRecorded =
    completionCounts.done + completionCounts.partial + completionCounts.missed;

  const mutedText = isDark ? "text-zinc-500" : "text-neutral-400";
  const headingText = isDark ? "text-white" : "text-neutral-900";
  const navCls = `flex items-center gap-1.5 text-sm font-medium transition-colors ${
    isDark ? "text-zinc-400 hover:text-zinc-100" : "text-neutral-500 hover:text-neutral-900"
  }`;
  const divider = isDark ? "border-zinc-800/60" : "border-neutral-100";
  const textareaCls = `w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed resize-none transition-colors focus:outline-none ${
    isDark
      ? "bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-600"
      : "bg-white border-neutral-200 text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400"
  }`;

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10">

        {/* Back nav */}
        <button onClick={() => guardedNavigate("/routines")} className={`${navCls} mb-10`}>
          <ArrowLeft className="size-4" />
          Back to Calendar
        </button>

        {/* Date header */}
        <div className="mb-8">
          <p className={`text-[11px] font-medium tracking-widest uppercase mb-1.5 ${mutedText}`}>
            {dayOfWeek}
          </p>
          <h1 className={`text-4xl sm:text-5xl font-light tracking-tight ${headingText}`}>
            {fullDate}
          </h1>
        </div>

        {/* Completion summary */}
        {isLoaded && totalRecorded > 0 && (
          <div className="flex items-center gap-4 mb-8 text-sm">
            {completionCounts.done > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500 inline-block" />
                <span className={isDark ? "text-zinc-400" : "text-neutral-600"}>
                  {completionCounts.done} Done
                </span>
              </span>
            )}
            {completionCounts.partial > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-400 inline-block" />
                <span className={isDark ? "text-zinc-400" : "text-neutral-600"}>
                  {completionCounts.partial} Partial
                </span>
              </span>
            )}
            {completionCounts.missed > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-red-500 inline-block" />
                <span className={isDark ? "text-zinc-400" : "text-neutral-600"}>
                  {completionCounts.missed} Missed
                </span>
              </span>
            )}
          </div>
        )}

        {/* Day-to-day navigation */}
        <div className="flex items-center justify-between mb-12">
          <button onClick={() => guardedNavigate(`/routine-tracker/${prevDate}`)} className={navCls}>
            <ArrowLeft className="size-3.5" />
            Previous Day
          </button>

          {!isToday && (
            <button
              onClick={() => guardedNavigate(`/routine-tracker/${todayDate}`)}
              className={`text-sm font-medium transition-colors ${
                isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-800"
              }`}
            >
              Today
            </button>
          )}

          <button onClick={() => guardedNavigate(`/routine-tracker/${nextDate}`)} className={navCls}>
            Next Day
            <ArrowLeft className="size-3.5 rotate-180" />
          </button>
        </div>

        {/* Empty state */}
        {isLoaded && activeRoutinesForDate.length === 0 && (
          <div className={`py-16 text-center ${mutedText}`}>
            <p className="text-base mb-1.5">No active routines for this date.</p>
            <p className="text-sm">Add routines from the calendar page to start tracking.</p>
          </div>
        )}

        {/* Routine cards */}
        {isLoaded && activeRoutinesForDate.length > 0 && (
          <div className="space-y-3">
            {activeRoutinesForDate.map((routine) => (
              <RoutineCard
                key={routine.id}
                routine={routine}
                date={date ?? format(new Date(), "yyyy-MM-dd")}
                isDark={isDark}
                onDirtyChange={handleDirtyChange}
              />
            ))}
          </div>
        )}

        {/* Daily reflection */}
        {isLoaded && activeRoutinesForDate.length > 0 && (
          <div className={`mt-10 pt-10 border-t ${divider}`}>
            <div className="mb-4">
              <p className={`text-[11px] font-medium tracking-widest uppercase mb-1 ${mutedText}`}>
                Daily Reflection
              </p>
              <p className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                How did the day go?
              </p>
            </div>

            <textarea
              rows={4}
              placeholder={"Slept late due to work.\nEnergy was low today.\nStrong discipline overall."}
              value={reflectionText}
              onChange={(e) => setReflectionText(e.target.value)}
              className={textareaCls}
            />

            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={handleSaveReflection}
                disabled={!reflectionDirty || reflectionSaving}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  reflectionJustSaved
                    ? isDark
                      ? "bg-emerald-900/40 text-emerald-400 border border-emerald-800"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : reflectionDirty && !reflectionSaving
                    ? "bg-indigo-600 text-white hover:bg-indigo-500"
                    : isDark
                    ? "bg-zinc-900 text-zinc-600 border border-zinc-800 cursor-not-allowed"
                    : "bg-neutral-100 text-neutral-400 border border-neutral-200 cursor-not-allowed"
                }`}
              >
                {reflectionJustSaved ? (
                  <span className="flex items-center gap-1.5">
                    <Check className="size-3.5" />
                    Saved
                  </span>
                ) : reflectionSaving ? (
                  "Saving…"
                ) : (
                  "Save Reflection"
                )}
              </button>

              {reflectionDirty && !reflectionSaving && !reflectionJustSaved && (
                <span className={`text-xs ${mutedText}`}>Unsaved changes</span>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Unsaved changes dialog */}
      {pendingNav !== null && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div
            className={`rounded-2xl border p-6 max-w-sm w-full shadow-2xl ${
              isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"
            }`}
          >
            <h3 className={`text-base font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>
              Unsaved changes detected.
            </h3>
            <p className={`text-sm mb-6 ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
              You have changes that have not been saved.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => { navigate(pendingNav!); setPendingNav(null); }}
                className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isDark ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                Leave Page
              </button>
              <button
                onClick={() => setPendingNav(null)}
                className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
              >
                Stay Here
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
