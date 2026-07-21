import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  MoreHorizontal,
  Pencil,
  Archive,
  X,
} from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useRoutines, Routine } from "../hooks/useRoutines";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";

// ─── Day indicator ────────────────────────────────────────────────────────────

type DayStatus = "done" | "partial" | "missed" | "none";

function getDayStatus(
  routines: Routine[],
  dateKey: string,
): DayStatus {
  // Only active routines on this date (effective_from ≤ date ≤ effective_to or null)
  const active = routines.filter(
    (r) =>
      r.effectiveFrom <= dateKey &&
      (r.effectiveTo === null || r.effectiveTo >= dateKey),
  );
  if (active.length === 0) return "none";

  const completions = active.map(
    (r) => r.completedDates[dateKey],
  );
  const hasAny = completions.some(Boolean);
  if (!hasAny) return "none";

  const statuses = completions.map((c) => c?.status);
  if (statuses.every((s) => s === "done")) return "done";
  if (statuses.some((s) => s === "not-done")) return "missed";
  if (statuses.some((s) => s === "partial")) return "partial";
  return "none";
}

const statusDot: Record<DayStatus, string> = {
  done: "bg-emerald-500",
  partial: "bg-amber-400",
  missed: "bg-red-500",
  none: "",
};
function formatTime(time: string | null) {
  if (!time) return "";

  return time.slice(0, 5);
}
// ─── Overflow menu ────────────────────────────────────────────────────────────

interface RoutineMenuProps {
  routine: Routine;
  isDark: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onClose: () => void;
}

function RoutineMenu({
  isDark,
  onEdit,
  onArchive,
  onClose,
}: RoutineMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Use click (not mousedown) so the trigger button's onClick fires first
    // and state settles before the outside-click handler evaluates.
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    // Small delay so the same click that opened the menu doesn't immediately close it
    const timer = setTimeout(() => {
      document.addEventListener("click", handler);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handler);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className={`absolute right-0 top-8 z-30 min-w-[160px] rounded-xl border shadow-xl py-1 ${
        isDark
          ? "bg-zinc-900 border-zinc-700"
          : "bg-white border-neutral-200"
      }`}
    >
      <button
        onClick={() => {
          onEdit();
          onClose();
        }}
        className={`flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-colors ${
          isDark
            ? "text-zinc-200 hover:bg-zinc-800"
            : "text-neutral-700 hover:bg-neutral-50"
        }`}
      >
        <Pencil className="size-3.5" />
        Edit Routine
      </button>
      <button
        onClick={() => {
          onArchive();
          onClose();
        }}
        className={`flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-colors ${
          isDark
            ? "text-amber-400 hover:bg-zinc-800"
            : "text-amber-600 hover:bg-amber-50"
        }`}
      >
        <Archive className="size-3.5" />
        Archive Routine
      </button>
    </div>
  );
}

// ─── Routine form modal ───────────────────────────────────────────────────────

interface RoutineModalProps {
  isDark: boolean;
  title: string;
  initial?: {
    block: string;
    startDate?: string;

    startTime?: string;
    endTime?: string;

    intent: string;
  };

  onSave: (
    block: string,
    startDate: string,
    startTime: string,
    endTime: string,
    intent: string,
  ) => Promise<void>;

  onClose: () => void;
}

function RoutineModal({
  isDark,
  title,
  initial,
  onSave,
  onClose,
}: RoutineModalProps) {
  const [block, setBlock] = useState(initial?.block ?? "");
  const [startDate, setStartDate] = useState(
    initial?.startDate ??
      new Date().toISOString().split("T")[0],
  );
  const [startTime, setStartTime] = useState(
    initial?.startTime ?? "",
  );

  const [endTime, setEndTime] = useState(
    initial?.endTime ?? "",
  );
  const [intent, setIntent] = useState(initial?.intent ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const inputCls = `w-full rounded-lg border px-3 py-2.5 text-sm focus:outline-none transition-colors ${
    isDark
      ? "bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus:border-zinc-500"
      : "bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400"
  }`;
  const labelCls = `block text-xs font-medium mb-1.5 ${isDark ? "text-zinc-400" : "text-neutral-500"}`;

  const handleSave = async () => {
    if (!block.trim()) {
      setError("Block name is required.");
      return;
    }
    if (!startTime) {
      setError("Start time is required.");
      return;
    }

    if (!endTime) {
      setError("End time is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(
        block.trim(),
        startDate,
        startTime,
        endTime,
        intent.trim(),
      );
      onClose();
    } catch (e: any) {
      setError(e?.message ?? "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div
        className={`rounded-2xl border w-full max-w-md shadow-2xl ${
          isDark
            ? "bg-zinc-900 border-zinc-800"
            : "bg-white border-neutral-200"
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 pt-5 pb-4 border-b ${isDark ? "border-zinc-800" : "border-neutral-100"}`}
        >
          <h3
            className={`text-base font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}
          >
            {title}
          </h3>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors ${isDark ? "text-zinc-500 hover:text-zinc-300" : "text-neutral-400 hover:text-neutral-700"}`}
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Fields */}
        <div className="px-6 py-5 space-y-4">
          <div>
            <label className={labelCls}>
              Block <span className="text-red-500">*</span>
            </label>
            <input
              autoFocus
              type="text"
              placeholder="e.g. Morning Routine"
              value={block}
              onChange={(e) => setBlock(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2.5 text-sm focus:outline-none transition-colors ${
                isDark
                  ? "bg-zinc-900 border-zinc-700 text-white"
                  : "bg-white border-neutral-300 text-neutral-900"
              }`}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>
                Start Time{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>
                End Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Intent</label>
            <input
              type="text"
              placeholder="e.g. Wake up and freshen up"
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
              className={inputCls}
            />
          </div>
          {error && (
            <p className="text-sm text-red-500">{error}</p>
          )}
        </div>

        {/* Actions */}
        <div className={`flex gap-3 px-6 pb-5`}>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving…" : "Save Routine"}
          </button>
          <button
            onClick={onClose}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isDark
                ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Archive confirmation ─────────────────────────────────────────────────────

interface ArchiveConfirmProps {
  isDark: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

function ArchiveConfirm({
  isDark,
  onConfirm,
  onClose,
}: ArchiveConfirmProps) {
  const [archiving, setArchiving] = useState(false);

  const handleConfirm = async () => {
    setArchiving(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div
        className={`rounded-2xl border w-full max-w-sm shadow-2xl p-6 ${
          isDark
            ? "bg-zinc-900 border-zinc-800"
            : "bg-white border-neutral-200"
        }`}
      >
        <h3
          className={`text-base font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}
        >
          Archive Routine?
        </h3>
        <p
          className={`text-sm mb-6 ${isDark ? "text-zinc-400" : "text-neutral-600"}`}
        >
          This routine will stop appearing from tomorrow onward.
          Historical completion records, reflections, and
          analytics will remain unchanged.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isDark
                ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
            }`}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={archiving}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm font-medium bg-amber-500 text-white hover:bg-amber-400 disabled:opacity-50 transition-colors"
          >
            {archiving ? "Archiving…" : "Archive Routine"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Calendar page ────────────────────────────────────────────────────────────

export function RoutineTracker() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { user, loading, isReady } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const routines = useRoutines((s) => s.routines);
  const loadRoutines = useRoutines((s) => s.loadRoutines);
  const addRoutine = useRoutines((s) => s.addRoutine);
  const updateRoutine = useRoutines((s) => s.updateRoutine);
  const archiveRoutine = useRoutines((s) => s.archiveRoutine);
  const restoreRoutine = useRoutines((s) => s.restoreRoutine);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRoutine, setEditingRoutine] =
    useState<Routine | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(
    null,
  );
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(
    null,
  );
  const [archivedExpanded, setArchivedExpanded] =
    useState(false);
  const [restoringRoutine, setRestoringRoutine] =
    useState<Routine | null>(null);

  useEffect(() => {
    if (!loading && user && isReady) {
      loadRoutines();
    }
  }, [loading, user, isReady, loadRoutines]);

  const todayKey = format(new Date(), "yyyy-MM-dd");

const activeRoutines = routines
  .filter((r) => r.effectiveTo === null)
  .sort((a, b) =>
    (a.startTime || "").localeCompare(b.startTime || ""),
  );

const archivedRoutines = routines
  .filter((r) => r.effectiveTo !== null)
  .sort((a, b) =>
    (a.startTime || "").localeCompare(b.startTime || ""),
  );

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({
    start: monthStart,
    end: monthEnd,
  });
  const firstDay = monthStart.getDay();

  const calendarDays: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  calendarDays.push(...daysInMonth);

  // Summary counts for the sidebar (active routines only)
  const doneDays = daysInMonth.filter(
    (d) =>
      getDayStatus(routines, format(d, "yyyy-MM-dd")) ===
      "done",
  ).length;
  const partialDays = daysInMonth.filter(
    (d) =>
      getDayStatus(routines, format(d, "yyyy-MM-dd")) ===
      "partial",
  ).length;
  const missedDays = daysInMonth.filter(
    (d) =>
      getDayStatus(routines, format(d, "yyyy-MM-dd")) ===
      "missed",
  ).length;

  const cardCls = `rounded-2xl border p-6 shadow-sm ${
    isDark
      ? "bg-zinc-950 border-zinc-800"
      : "bg-white border-neutral-200"
  }`;

  return (
    <div
      className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}
    >
      <div className="mx-auto max-w-[1500px] px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1
            className={`text-3xl font-bold tracking-tight ${
              isDark ? "text-white" : "text-neutral-900"
            }`}
          >
            Routine Tracker
          </h1>
          <p
            className={`text-sm mt-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
          >
            Review your daily routine adherence. Click any date
            to log completions.
          </p>
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar */}
          <div className="lg:col-span-2">
            <div className={cardCls}>
              {/* Calendar header */}
              <div className="flex items-center justify-between mb-6">
                <h2
                  className={`text-lg font-semibold ${
                    isDark ? "text-white" : "text-neutral-900"
                  }`}
                >
                  {format(currentMonth, "MMMM yyyy")}
                </h2>

                <div className="flex gap-2">
                  <select
                    value={currentMonth.getMonth()}
                    onChange={(e) =>
                      setCurrentMonth(
                        new Date(
                          currentMonth.getFullYear(),
                          Number(e.target.value),
                          1,
                        ),
                      )
                    }
                    className={`h-8 rounded-lg border px-2 text-sm font-medium ${
                      isDark
                        ? "bg-zinc-900 border-zinc-700 text-white"
                        : "bg-neutral-100 border-neutral-200 text-neutral-900"
                    }`}
                  >
                    {[
                      "January",
                      "February",
                      "March",
                      "April",
                      "May",
                      "June",
                      "July",
                      "August",
                      "September",
                      "October",
                      "November",
                      "December",
                    ].map((m, i) => (
                      <option key={m} value={i}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() =>
                      setCurrentMonth(
                        subMonths(currentMonth, 1),
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    <ChevronLeft className="size-4" />
                  </button>

                  <button
                    onClick={() =>
                      setCurrentMonth(
                        addMonths(currentMonth, 1),
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    <ChevronRight className="size-4" />
                  </button>

                  <button
                    onClick={() => setCurrentMonth(new Date())}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    Today
                  </button>
                </div>
              </div>

              {/* Weekday headers */}
              <div className="grid grid-cols-7 gap-2">
                {[
                  "Sun",
                  "Mon",
                  "Tue",
                  "Wed",
                  "Thu",
                  "Fri",
                  "Sat",
                ].map((d) => (
                  <div
                    key={d}
                    className={`text-center text-xs font-medium py-2 ${
                      isDark
                        ? "text-zinc-500"
                        : "text-neutral-500"
                    }`}
                  >
                    {d}
                  </div>
                ))}

                {calendarDays.map((day, i) => {
                  if (!day) return <div key={`empty-${i}`} />;

                  const isToday = isSameDay(day, new Date());
                  const dateKey = format(day, "yyyy-MM-dd");
                  const status = getDayStatus(
                    routines,
                    dateKey,
                  );
                  const hasData = status !== "none";

                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() =>
                        navigate(`/routine-tracker/${dateKey}`)
                      }
                      className={`relative aspect-square rounded-lg p-2 text-left transition-all ${
                        isToday
                          ? isDark
                            ? "bg-indigo-500/20 border-2 border-indigo-500"
                            : "bg-indigo-50 border-2 border-indigo-500"
                          : hasData
                            ? isDark
                              ? "bg-zinc-900 hover:bg-zinc-800 border border-zinc-700"
                              : "bg-neutral-50 hover:bg-neutral-100 border border-neutral-200"
                            : isDark
                              ? "hover:bg-zinc-900/50 border border-transparent"
                              : "hover:bg-neutral-50 border border-transparent"
                      }`}
                    >
                      <div
                        className={`text-sm font-medium ${
                          isToday
                            ? "text-indigo-600"
                            : isDark
                              ? "text-white"
                              : "text-neutral-900"
                        }`}
                      >
                        {format(day, "d")}
                      </div>

                      {status !== "none" && (
                        <div className="mt-1">
                          <div
                            className={`size-1.5 rounded-full ${statusDot[status]}`}
                          />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div
                className={`flex items-center gap-5 mt-6 pt-5 border-t ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}
              >
                {(
                  [
                    ["bg-emerald-500", "All done"],
                    ["bg-amber-400", "Partial"],
                    ["bg-red-500", "Missed"],
                  ] as [string, string][]
                ).map(([dot, label]) => (
                  <div
                    key={label}
                    className="flex items-center gap-1.5"
                  >
                    <div
                      className={`size-2 rounded-full ${dot}`}
                    />
                    <span
                      className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}
                    >
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
 
            {/* Active routines management */}
            <div className={cardCls}>
              {/* Section header with Add button */}
              <div className="flex items-center justify-between mb-4">
                <h3
                  className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}
                >
                  Active Routines
                </h3>
                <button
                  onClick={() => setShowAddModal(true)}
                  className={`flex items-center gap-1 text-xs font-medium transition-colors ${
                    isDark
                      ? "text-indigo-400 hover:text-indigo-300"
                      : "text-indigo-600 hover:text-indigo-800"
                  }`}
                >
                  <Plus className="size-3.5" />
                  Add Routine
                </button>
              </div>

              {/* Routine list */}
              {activeRoutines.length === 0 ? (
                <p
                  className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}
                >
                  No active routines. Add one to get started.
                </p>
              ) : (
                <div className="space-y-3">
                  {activeRoutines.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start gap-2 relative"
                    >
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-medium leading-tight truncate ${isDark ? "text-zinc-300" : "text-neutral-700"}`}
                        >
                          {r.block}
                        </p>
                        {r.startTime && r.endTime && (
                          <p
                            className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}
                          >
                            {formatTime(r.startTime)} - {formatTime(r.endTime)}
                          </p>
                        )}
                      </div>

                      {/* Overflow trigger */}
                      <button
                        onClick={() =>
                          setMenuOpenFor(
                            menuOpenFor === r.id ? null : r.id,
                          )
                        }
                        className={`flex-shrink-0 p-1.5 rounded-md transition-colors ${
                          isDark
                            ? "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                            : "text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100"
                        }`}
                      >
                        <MoreHorizontal className="size-4" />
                      </button>

                      {/* Overflow menu */}
                      {menuOpenFor === r.id && (
                        <RoutineMenu
                          routine={r}
                          isDark={isDark}
                          onEdit={() => setEditingRoutine(r)}
                          onArchive={() => setArchivingId(r.id)}
                          onClose={() => setMenuOpenFor(null)}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Archived routines */}
            {archivedRoutines.length > 0 && (
              <div className={cardCls}>
                <button
                  onClick={() => setArchivedExpanded((v) => !v)}
                  className="flex items-center justify-between w-full"
                >
                  <h3
                    className={`text-sm font-semibold ${isDark ? "text-zinc-400" : "text-neutral-500"}`}
                  >
                    Archived Routines
                  </h3>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}
                    >
                      {archivedRoutines.length}
                    </span>
                    {archivedExpanded ? (
                      <ChevronUp
                        className={`size-3.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}
                      />
                    ) : (
                      <ChevronDown
                        className={`size-3.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}
                      />
                    )}
                  </div>
                </button>

                {archivedExpanded && (
                  <div className="mt-4 space-y-3">
                    {archivedRoutines.map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-3 ${isDark ? "border-zinc-800 bg-zinc-900/40" : "border-neutral-100 bg-neutral-50"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-sm font-medium leading-tight truncate ${isDark ? "text-zinc-400" : "text-neutral-600"}`}
                            >
                              {r.block}
                            </p>
                            {r.startTime && r.endTime && (
                              <p
                                className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}
                              >
                                {formatTime(r.startTime)} - {formatTime(r.endTime)}
                              </p>
                            )}
                            <p
                              className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}
                            >
                              Archived{" "}
                              {format(
                                new Date(
                                  r.effectiveTo! + "T00:00:00",
                                ),
                                "d MMM yyyy",
                              )}
                            </p>
                          </div>
                          <button
                            onClick={() =>
                              setRestoringRoutine(r)
                            }
                            className={`flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors ${
                              isDark
                                ? "border-zinc-600 text-zinc-300 hover:border-zinc-400 hover:text-white"
                                : "border-neutral-300 text-neutral-600 hover:border-neutral-500 hover:text-neutral-900"
                            }`}
                          >
                            Restore
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Add modal ─────────────────────────────────────────────────────────── */}
      {showAddModal && (
        <RoutineModal
          isDark={isDark}
          title="Add Routine"
          onSave={addRoutine}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {/* ── Restore modal ─────────────────────────────────────────────────────── */}
      {restoringRoutine && (
        <RoutineModal
          isDark={isDark}
          title="Restore Routine"
          initial={{
            block: restoringRoutine.block,
            startDate: restoringRoutine.effectiveFrom,
            startTime: restoringRoutine.startTime ?? "",
            endTime: restoringRoutine.endTime ?? "",
            intent: restoringRoutine.intent,
          }}
          onSave={(
            block,
            startDate,
            startTime,
            endTime,
            intent,
          ) =>
            restoreRoutine(
              restoringRoutine.id,
              block,
              startDate,
              startTime,
              endTime,
              intent,
            )
          }
          onClose={() => setRestoringRoutine(null)}
        />
      )}

      {/* ── Edit modal ────────────────────────────────────────────────────────── */}
      {editingRoutine && (
        <RoutineModal
          isDark={isDark}
          title="Edit Routine"
          initial={{
            block: editingRoutine.block,
            startDate: editingRoutine.effectiveFrom,
            startTime: editingRoutine.startTime ?? "",
            endTime: editingRoutine.endTime ?? "",
            intent: editingRoutine.intent,
          }}
          onSave={(
            block,
            startDate,
            startTime,
            endTime,
            intent,
          ) =>
            updateRoutine(
              editingRoutine.id,
              block,
              startDate,
              startTime,
              endTime,
              intent,
            )
          }
          onClose={() => setEditingRoutine(null)}
        />
      )}

      {/* ── Archive confirmation ──────────────────────────────────────────────── */}
      {archivingId && (
        <ArchiveConfirm
          isDark={isDark}
          onConfirm={() => archiveRoutine(archivingId)}
          onClose={() => setArchivingId(null)}
        />
      )}
    </div>
  );
}