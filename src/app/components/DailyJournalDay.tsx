import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useJournalStore, JournalEntry } from "../hooks/useJournalStore";
import { format, addDays, subDays } from "date-fns";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime12h(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

function nowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// ─── Inline editor for a single entry ────────────────────────────────────────

interface EntryEditorProps {
  entry: JournalEntry;
  isDark: boolean;
  onSave: (updates: { entryTime: string; title: string; content: string }) => Promise<void>;
  onCancel: () => void;
}

function EntryEditor({ entry, isDark, onSave, onCancel }: EntryEditorProps) {
  const [time, setTime] = useState(entry.entryTime);
  const [title, setTitle] = useState(entry.title);
  const [content, setContent] = useState(entry.content);
  const [saving, setSaving] = useState(false);

  const mutedText = isDark ? "text-zinc-500" : "text-neutral-400";
  const labelCls = `text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`;
  const inputCls = `rounded-lg border px-3 text-sm ${
    isDark
      ? "bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600"
      : "bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400"
  }`;

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      await onSave({ entryTime: time, title: title.trim(), content: content.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 py-8">
      {/* Time + Title */}
      <div className="flex gap-4 items-end">
        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Time</label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`${inputCls} h-9 w-32`}
          />
        </div>
        <div className="flex flex-col gap-1.5 flex-1">
          <label className={labelCls}>
            Title{" "}
            <span className="normal-case opacity-50 tracking-normal">(optional)</span>
          </label>
          <input
            type="text"
            placeholder="Give this entry a title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${inputCls} h-9`}
          />
        </div>
      </div>

      {/* Reflection */}
      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Reflection</label>
        <textarea
          autoFocus
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={7}
          className={`${inputCls} px-4 py-3 leading-relaxed resize-none`}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handleSave}
          disabled={!content.trim() || saving}
          className="px-5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          onClick={onCancel}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            isDark
              ? "text-zinc-400 hover:text-zinc-200"
              : "text-neutral-500 hover:text-neutral-700"
          }`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export function DailyJournalDay() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { user, loading, isReady } = useAuth();

  const loadDay = useJournalStore((s) => s.loadDay);
  // Subscribe directly to the day slice so the component re-renders on every store mutation
  const day = useJournalStore((s) => (date ? s.days[date] : undefined));
  const createEntry = useJournalStore((s) => s.createEntry);
  const updateEntry = useJournalStore((s) => s.updateEntry);
  const deleteEntry = useJournalStore((s) => s.deleteEntry);

  const [isLoaded, setIsLoaded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTime, setComposerTime] = useState(nowTime());
  const [composerTitle, setComposerTitle] = useState("");
  const [composerText, setComposerText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      if (!loading && user && isReady && date) {
        await loadDay(date);
        setIsLoaded(true);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, isReady, date]);

  const entries = day?.entries ?? [];

  // Dirty when composer has text or an entry is being edited
  const isDirty = (composerOpen && composerText.trim() !== "") || editingId !== null;

  const guardedNavigate = (path: string) => {
    if (isDirty && !window.confirm("You have unsaved changes.\n\nLeave anyway? Your changes will be lost.")) return;
    navigate(path);
  };

  // Block browser refresh / tab-close when dirty
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const parsedDate = date ? new Date(date + "T00:00:00") : new Date();
  const dayOfWeek = format(parsedDate, "EEEE");
  const fullDate = format(parsedDate, "d MMMM yyyy");
  const prevDate = format(subDays(parsedDate, 1), "yyyy-MM-dd");
  const nextDate = format(addDays(parsedDate, 1), "yyyy-MM-dd");

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleSaveNewEntry = async () => {
    if (!composerText.trim() || !date) return;
    setSaving(true);
    try {
      await createEntry(date, composerTime, composerTitle.trim(), composerText.trim());
      setComposerOpen(false);
      setComposerTime(nowTime());
      setComposerTitle("");
      setComposerText("");
    } catch (err) {
      console.error("Failed to save entry:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEntry = async (
    entryId: string,
    updates: { entryTime: string; title: string; content: string },
  ) => {
    if (!date) return;
    await updateEntry(entryId, date, updates);
    setEditingId(null);
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!date) return;
    const confirmed = window.confirm(
      "Delete this journal entry?\n\nThis action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await deleteEntry(entryId, date);
    } catch (err) {
      console.error("Failed to delete entry:", err);
    }
  };

  // ── Shared style tokens ────────────────────────────────────────────────────

  const mutedText = isDark ? "text-zinc-500" : "text-neutral-400";
  const bodyText = isDark ? "text-zinc-300" : "text-neutral-700";
  const headingText = isDark ? "text-white" : "text-neutral-900";
  const divider = isDark ? "border-zinc-800/60" : "border-neutral-100";
  const inputCls = `rounded-lg border px-3 text-sm ${
    isDark
      ? "bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600"
      : "bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400"
  }`;
  const labelCls = `text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`;

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
      <div className="mx-auto max-w-2xl px-6 py-10">

        {/* ── Back nav ─────────────────────────────────────────────────── */}
        <button
          onClick={() => guardedNavigate("/daily-journal")}
          className={`flex items-center gap-1.5 text-sm font-medium mb-10 transition-colors ${
            isDark
              ? "text-zinc-400 hover:text-zinc-100"
              : "text-neutral-500 hover:text-neutral-900"
          }`}
        >
          <ArrowLeft className="size-4" />
          Back to Journal
        </button>

        {/* ── Date header ──────────────────────────────────────────────── */}
        <div className="mb-10">
          <p className={`text-[11px] font-medium tracking-widest uppercase mb-1.5 ${mutedText}`}>
            {dayOfWeek}
          </p>
          <h1 className={`text-5xl font-light tracking-tight ${headingText}`}>
            {fullDate}
          </h1>
        </div>

        {/* ── Day-to-day navigation ─────────────────────────────────────── */}
        <div className={`flex items-center justify-between mb-14 text-sm font-medium`}>
          <button
            onClick={() => guardedNavigate(`/daily-journal/${prevDate}`)}
            className={`flex items-center gap-1.5 transition-colors ${
              isDark
                ? "text-zinc-400 hover:text-zinc-100"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <ArrowLeft className="size-3.5" />
            Previous Day
          </button>
          <button
            onClick={() => guardedNavigate(`/daily-journal/${nextDate}`)}
            className={`flex items-center gap-1.5 transition-colors ${
              isDark
                ? "text-zinc-400 hover:text-zinc-100"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Next Day
            <ArrowLeft className="size-3.5 rotate-180" />
          </button>
        </div>

        {/* ── Empty state ───────────────────────────────────────────────── */}
        {isLoaded && entries.length === 0 && !composerOpen && (
          <div className={`py-16 text-center ${mutedText}`}>
            <p className="text-base mb-1.5">No entries yet.</p>
            <p className="text-sm">Capture your first thought, observation, or reflection.</p>
          </div>
        )}

        {/* ── Entries ──────────────────────────────────────────────────── */}
        <div>
          {entries.map((entry, i) => (
            <div key={entry.id}>
              {editingId === entry.id ? (
                /* ── Inline editor ──────────────────────────────────── */
                <EntryEditor
                  entry={entry}
                  isDark={isDark}
                  onSave={(updates) => handleUpdateEntry(entry.id, updates)}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                /* ── Read view ──────────────────────────────────────── */
                <div className="group relative py-8">

                  {/* Hover actions */}
                  <div className="absolute -right-2 top-8 flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setEditingId(entry.id)}
                      className={`flex items-center gap-1 text-xs font-medium transition-colors ${
                        isDark
                          ? "text-zinc-400 hover:text-zinc-100"
                          : "text-neutral-400 hover:text-neutral-800"
                      }`}
                    >
                      <Pencil className="size-3" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeleteEntry(entry.id)}
                      className={`flex items-center gap-1 text-xs font-medium transition-colors ${
                        isDark
                          ? "text-zinc-400 hover:text-red-400"
                          : "text-neutral-400 hover:text-red-600"
                      }`}
                    >
                      <Trash2 className="size-3" />
                      Delete
                    </button>
                  </div>

                  {/* Time */}
                  <time
                    className={`block text-[11px] font-medium tracking-widest uppercase mb-3 ${mutedText}`}
                  >
                    {formatTime12h(entry.entryTime)}
                  </time>

                  {/* Optional title */}
                  {entry.title && (
                    <h2 className={`text-lg font-semibold mb-3 ${headingText}`}>
                      {entry.title}
                    </h2>
                  )}

                  {/* Body */}
                  <p className={`text-base leading-relaxed whitespace-pre-wrap ${bodyText}`}>
                    {entry.content}
                  </p>
                </div>
              )}

              {/* Thin divider between entries */}
              {i < entries.length - 1 && editingId !== entry.id && (
                <hr className={`border-t ${divider}`} />
              )}
            </div>
          ))}
        </div>

        {/* ── New Entry composer ────────────────────────────────────────── */}
        <div
          className={
            entries.length > 0
              ? `border-t ${divider} mt-2 pt-8`
              : isLoaded && entries.length === 0
              ? "mt-6"
              : "mt-0"
          }
        >
          {!composerOpen ? (
            <button
              onClick={() => {
                setComposerOpen(true);
                setComposerTime(nowTime());
              }}
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                isDark
                  ? "text-zinc-400 hover:text-zinc-100"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              <Plus className="size-4" />
              New Entry
            </button>
          ) : (
            <div className="space-y-5">

              {/* Time + Title row */}
              <div className="flex gap-4 items-end">
                <div className="flex flex-col gap-1.5">
                  <label className={labelCls}>Time</label>
                  <input
                    type="time"
                    value={composerTime}
                    onChange={(e) => setComposerTime(e.target.value)}
                    className={`${inputCls} h-9 w-32`}
                  />
                </div>
                <div className="flex flex-col gap-1.5 flex-1">
                  <label className={labelCls}>
                    Title{" "}
                    <span className="normal-case opacity-50 tracking-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Give this entry a title..."
                    value={composerTitle}
                    onChange={(e) => setComposerTitle(e.target.value)}
                    className={`${inputCls} h-9`}
                  />
                </div>
              </div>

              {/* Reflection textarea */}
              <div className="flex flex-col gap-1.5">
                <label className={labelCls}>Reflection</label>
                <textarea
                  autoFocus
                  placeholder="What's on your mind?"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  rows={7}
                  className={`${inputCls} px-4 py-3 leading-relaxed resize-none`}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={handleSaveNewEntry}
                  disabled={!composerText.trim() || saving}
                  className="px-5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
                >
                  {saving ? "Saving…" : "Save Entry"}
                </button>
                <button
                  onClick={() => {
                    setComposerOpen(false);
                    setComposerTitle("");
                    setComposerText("");
                  }}
                  className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isDark
                      ? "text-zinc-400 hover:text-zinc-200"
                      : "text-neutral-500 hover:text-neutral-700"
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
