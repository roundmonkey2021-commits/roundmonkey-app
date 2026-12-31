import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useJournalStore } from "../hooks/useJournalStore";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  eachMonthOfInterval,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";

function formatTime12h(time: string): string {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

export function DailyJournal() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { user, loading, isReady } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Export date range state (defaults to current month start -> today)
  const [exportFrom, setExportFrom] = useState(() =>
    format(startOfMonth(new Date()), "yyyy-MM-dd"),
  );
  const [exportTo, setExportTo] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [isExporting, setIsExporting] = useState(false);

  const days = useJournalStore((s) => s.days);
  const loadMonth = useJournalStore((s) => s.loadMonth);
  const getEntryCount = useJournalStore((s) => s.getEntryCount);

  // Reload when month or auth changes
  useEffect(() => {
    if (!loading && user && isReady) {
      loadMonth(currentMonth.getFullYear(), currentMonth.getMonth());
    }
  }, [loading, user, isReady, currentMonth, loadMonth]);

  // Export handler: ensures all months in range are loaded, filters by date, and downloads .md
  const handleExportRange = async () => {
    if (!exportFrom || !exportTo) return;
    if (exportFrom > exportTo) {
      alert("'From' date must be on or before 'To' date.");
      return;
    }

    setIsExporting(true);
    try {
      const start = new Date(exportFrom + "T00:00:00");
      const end = new Date(exportTo + "T00:00:00");

      // Load every month spanned by [start, end] into Zustand store
      const monthsInRange = eachMonthOfInterval({ start, end });
      for (const m of monthsInRange) {
        await loadMonth(m.getFullYear(), m.getMonth());
      }

      // Read freshest days snapshot directly from store after loading
      const latestDays = useJournalStore.getState().days;

      const matchingDates = Object.keys(latestDays)
        .filter(
          (dateKey) =>
            dateKey >= exportFrom &&
            dateKey <= exportTo &&
            (latestDays[dateKey]?.entries.length ?? 0) > 0,
        )
        .sort(); // chronological order

      if (matchingDates.length === 0) {
        alert(`No journal entries found between ${exportFrom} and ${exportTo}.`);
        return;
      }

      const mdContent = matchingDates
        .map((dateKey) => {
          const prettyDate = format(
            new Date(dateKey + "T00:00:00"),
            "EEEE, d MMMM yyyy",
          );
          const entries = [...(latestDays[dateKey]?.entries ?? [])].sort((a, b) =>
            (a.entryTime || "").localeCompare(b.entryTime || ""),
          );

          const renderedEntries = entries
            .map((e) => {
              const headerParts = [
                e.entryTime ? formatTime12h(e.entryTime) : "",
                e.title || "",
              ].filter(Boolean);
              const header =
                headerParts.length > 0 ? `### ${headerParts.join(" — ")}\n` : "";
              return `${header}${e.content}`;
            })
            .join("\n\n");

          return `## ${prettyDate} (${dateKey})\n\n${renderedEntries}`;
        })
        .join("\n\n---\n\n");

      const blob = new Blob([mdContent], {
        type: "text/markdown;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `daily-journal-${exportFrom}-to-${exportTo}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export journal:", err);
      alert("Failed to export journal entries.");
    } finally {
      setIsExporting(false);
    }
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const firstDay = monthStart.getDay();

  const calendarDays: (Date | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  calendarDays.push(...daysInMonth);

  // Dates with entries in the current month (for summary counts)
  const monthPrefix = format(currentMonth, "yyyy-MM");
  const datesWithEntries = Object.keys(days).filter(
    (d) => d.startsWith(monthPrefix) && (days[d]?.entries.length ?? 0) > 0,
  );
  const totalMonthEntries = datesWithEntries.reduce(
    (sum, d) => sum + (days[d]?.entries.length ?? 0),
    0,
  );

  // Recent journaled dates across all loaded months (newest first)
  const recentEntryDates = Object.keys(days)
    .filter((d) => (days[d]?.entries.length ?? 0) > 0)
    .sort()
    .reverse()
    .slice(0, 5);

  const cardCls = `rounded-2xl border p-6 shadow-sm ${
    isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
  }`;

  const dateInputCls = `h-8 rounded-lg border px-2.5 text-xs font-medium ${
    isDark
      ? "bg-zinc-900 border-zinc-700 text-zinc-200 [color-scheme:dark]"
      : "bg-white border-neutral-200 text-neutral-800"
  }`;

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
      <div className="mx-auto max-w-[1500px] px-4 py-8">

        {/* Header + Date-Range Export Bar */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              className={`text-3xl font-bold tracking-tight ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              Daily Journal
            </h1>
            <p className={`text-sm mt-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Reflect on your trading day. Capture thoughts and observations.
            </p>
          </div>

          {/* Date Selector + Export Button */}
          <div
            className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 ${
              isDark
                ? "bg-zinc-950 border-zinc-800"
                : "bg-white border-neutral-200 shadow-sm"
            }`}
          >
            <span
              className={`text-xs font-medium ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              From
            </span>
            <input
              type="date"
              value={exportFrom}
              onChange={(e) => setExportFrom(e.target.value)}
              className={dateInputCls}
            />

            <span
              className={`text-xs font-medium ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              To
            </span>
            <input
              type="date"
              value={exportTo}
              onChange={(e) => setExportTo(e.target.value)}
              className={dateInputCls}
            />

            <button
              onClick={handleExportRange}
              disabled={isExporting || !exportFrom || !exportTo}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              <Download className="size-3.5" />
              {isExporting ? "Exporting…" : "Export (.md)"}
            </button>
          </div>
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
                        new Date(currentMonth.getFullYear(), Number(e.target.value), 1),
                      )
                    }
                    className={`h-8 rounded-lg border px-2 text-sm font-medium ${
                      isDark
                        ? "bg-zinc-900 border-zinc-700 text-white"
                        : "bg-neutral-100 border-neutral-200 text-neutral-900"
                    }`}
                  >
                    {[
                      "January","February","March","April","May","June",
                      "July","August","September","October","November","December",
                    ].map((m, i) => (
                      <option key={m} value={i}>{m}</option>
                    ))}
                  </select>

                  <button
                    onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    <ChevronLeft className="size-4" />
                  </button>

                  <button
                    onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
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

              {/* Calendar grid */}
              <div className="grid grid-cols-7 gap-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className={`text-center text-xs font-medium py-2 ${
                      isDark ? "text-zinc-500" : "text-neutral-500"
                    }`}
                  >
                    {d}
                  </div>
                ))}

                {calendarDays.map((day, index) => {
                  if (!day) return <div key={`empty-${index}`} />;

                  const isToday = isSameDay(day, new Date());
                  const dateKey = format(day, "yyyy-MM-dd");
                  const entryCount = getEntryCount(dateKey);
                  const hasData = entryCount > 0;

                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => navigate(`/daily-journal/${dateKey}`)}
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

                      {/* Entry count dots — up to 3 */}
                      {entryCount > 0 && (
                        <div className="flex gap-0.5 mt-1">
                          {Array.from({ length: Math.min(entryCount, 3) }).map((_, i) => (
                            <div
                              key={i}
                              className={`size-1.5 rounded-full ${
                                isToday ? "bg-indigo-400" : "bg-indigo-500"
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">

            {/* This Month summary */}
            <div className={cardCls}>
              <h3
                className={`text-sm font-semibold mb-4 ${
                  isDark ? "text-white" : "text-neutral-900"
                }`}
              >
                This Month
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Entries
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {totalMonthEntries}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Days Journaled
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {datesWithEntries.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Recent entries */}
            {recentEntryDates.length > 0 && (
              <div className={cardCls}>
                <h3
                  className={`text-sm font-semibold mb-4 ${
                    isDark ? "text-white" : "text-neutral-900"
                  }`}
                >
                  Recent
                </h3>
                <div className="space-y-2">
                  {recentEntryDates.map((date) => {
                    const count = days[date]?.entries.length ?? 0;
                    return (
                      <button
                        key={date}
                        onClick={() => navigate(`/daily-journal/${date}`)}
                        className={`w-full flex items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          isDark
                            ? "border-zinc-800 hover:bg-zinc-900"
                            : "border-neutral-200 hover:bg-neutral-50"
                        }`}
                      >
                        <span
                          className={`text-sm font-medium ${
                            isDark ? "text-white" : "text-neutral-900"
                          }`}
                        >
                          {format(new Date(date + "T00:00:00"), "EEE, d MMM")}
                        </span>
                        <span className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
                          {count} {count === 1 ? "entry" : "entries"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* About */}
            <div className={cardCls}>
              <h3
                className={`text-sm font-semibold mb-3 ${
                  isDark ? "text-white" : "text-neutral-900"
                }`}
              >
                Daily Journal
              </h3>
              <p className={`text-xs leading-relaxed ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                Capture thoughts, observations, and reflections throughout your trading day. Click any date to open your journal.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
