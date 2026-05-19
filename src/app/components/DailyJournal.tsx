import { useState, useMemo, useEffect } from "react";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { useDailyJournal } from "../hooks/useDailyJournal";

import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Check,
  Edit,
} from "lucide-react";

import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export function DailyJournal() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const { user, loading, isReady } = useAuth();

  const [currentMonth, setCurrentMonth] = useState(new Date());

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedDate, setSelectedDate] = useState<Date | null>(
    null,
  );

  const [isEditMode, setIsEditMode] = useState(false);

  const [journalText, setJournalText] = useState("");

  const [newTodoText, setNewTodoText] = useState("");

  const entries = useDailyJournal((state) => state.entries);

  const loadEntries = useDailyJournal(
    (state) => state.loadEntries,
  );

  const getEntry = useDailyJournal.getState().getEntry;

  const saveEntry = useDailyJournal.getState().saveEntry;

  const addTodoItem = useDailyJournal.getState().addTodoItem;

  const toggleTodoItem =
    useDailyJournal.getState().toggleTodoItem;

  const deleteTodoItem =
    useDailyJournal.getState().deleteTodoItem;

  useEffect(() => {
    if (!loading && user && isReady) {
      loadEntries();
    }
  }, [loading, user, isReady, loadEntries]);

  const monthPrefix = format(currentMonth, "yyyy-MM");

  const datesWithEntries = useMemo(() => {
    return Object.keys(entries).filter(
      (date) =>
        date.startsWith(monthPrefix) &&
        entries[date].journalText.trim() !== "",
    );
  }, [entries, monthPrefix]);

  const datesWithTodos = useMemo(() => {
    return Object.keys(entries).filter(
      (date) =>
        date.startsWith(monthPrefix) &&
        entries[date].todoList.length > 0,
    );
  }, [entries, monthPrefix]);

  const focusDays = new Set([
    ...datesWithEntries,
    ...datesWithTodos,
  ]).size;

  const monthStart = startOfMonth(currentMonth);

  const monthEnd = endOfMonth(currentMonth);

  const daysInMonth = eachDayOfInterval({
    start: monthStart,
    end: monthEnd,
  });

  const firstDay = monthStart.getDay();

  const calendarDays: (Date | null)[] = [];

  for (let i = 0; i < firstDay; i++) {
    calendarDays.push(null);
  }

  calendarDays.push(...daysInMonth);

  const completionRate = Math.round(
    (focusDays / daysInMonth.length) * 100,
  );

  const sortedEntryDates = [...datesWithEntries]
    .sort()
    .reverse();

  const latestEntryDate = sortedEntryDates[0] || null;

  const recentEntries = sortedEntryDates.slice(0, 3);

  const prompts = [
    "What habit helped most this month?",
    "Where did discipline slip recently?",
    "What repeated mistake can be removed?",
    "What created the best mental state?",
  ];

  const reflectionPrompt =
    prompts[currentMonth.getMonth() % prompts.length];

  const handleDateClick = (date: Date) => {
    const key = format(date, "yyyy-MM-dd");

    const entry = getEntry(key);

    setSelectedDate(date);
    setJournalText(entry?.journalText || "");

    setIsEditMode(
      !entry ||
        (!entry.journalText && entry.todoList.length === 0),
    );

    setIsModalOpen(true);
  };

  const dateStr = selectedDate
    ? format(selectedDate, "yyyy-MM-dd")
    : "";

  const currentEntry = selectedDate
    ? getEntry(dateStr)
    : undefined;

  const todoList = currentEntry?.todoList || [];

  const hasExistingEntry =
    currentEntry &&
    (currentEntry.journalText ||
      currentEntry.todoList.length > 0);

  const handleSave = () => {
    if (!selectedDate) return;

    saveEntry(dateStr, journalText, todoList);

    setIsModalOpen(false);
    setIsEditMode(false);
    setNewTodoText("");
  };

  const handleAddTodo = () => {
    if (newTodoText.trim() && selectedDate) {
      addTodoItem(dateStr, newTodoText.trim());

      setNewTodoText("");
    }
  };

  const hasJournalEntry = (day: Date) =>
    datesWithEntries.includes(format(day, "yyyy-MM-dd"));

  const hasTodoItems = (day: Date) =>
    datesWithTodos.includes(format(day, "yyyy-MM-dd"));

  const openLatestEntry = () => {
    if (!latestEntryDate) return;

    handleDateClick(new Date(latestEntryDate));
  };

  return (
    <div
      className={`min-h-screen ${
        isDark ? "bg-zinc-950" : "bg-neutral-50"
      }`}
    >
      <div className="max-w-[1500px] mx-auto px-4 py-8">
        {/* HEADER */}
        <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">
              Daily Journal
            </h1>

            <p className="mt-2 text-neutral-500">
              Reflect on past trades. Plan tomorrow’s edge.
            </p>

            <div className="mt-2 text-sm text-neutral-400">
              {format(currentMonth, "MMMM yyyy")}
            </div>
          </div>

          <div className="flex gap-3 flex-wrap">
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
              className="h-10 rounded-xl border px-3"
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

            <Button
              variant="outline"
              onClick={() => setCurrentMonth(new Date())}
            >
              Today
            </Button>

            <Button onClick={() => handleDateClick(new Date())}>
              Quick Add
            </Button>
          </div>
        </div>

        {/* METRICS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            ["Entries", datesWithEntries.length],
            ["Planned", datesWithTodos.length],
            ["Focus Days", focusDays],
            ["Completion", `${completionRate}%`],
          ].map(([l, v]) => (
            <Card
              key={String(l)}
              className={`border ${
                isDark ? "bg-zinc-900 border-zinc-800" : ""
              }`}
            >
              <CardContent className="p-4">
                <p className="text-xs text-neutral-500">{l}</p>

                <h3 className="text-2xl font-bold mt-2">{v}</h3>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* MAIN */}
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 mb-8">
          {/* CALENDAR */}
          <div className="lg:col-span-7">
            <Card
              className={`border ${
                isDark ? "bg-zinc-900 border-zinc-800" : ""
              }`}
            >
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold">
                    {format(currentMonth, "MMMM yyyy")}
                  </h2>

                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setCurrentMonth(
                          subMonths(currentMonth, 1),
                        )
                      }
                    >
                      <ChevronLeft className="size-5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setCurrentMonth(
                          addMonths(currentMonth, 1),
                        )
                      }
                    >
                      <ChevronRight className="size-5" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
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
                      className={`text-center text-sm font-semibold py-2 ${
                        isDark
                          ? "text-zinc-500"
                          : "text-neutral-500"
                      }`}
                    >
                      {d}
                    </div>
                  ))}

                  {calendarDays.map((day, index) => {
                    if (!day) return <div key={index} />;

                    const isToday = isSameDay(day, new Date());

                    return (
                      <button
                        key={day.toISOString()}
                        onClick={() => handleDateClick(day)}
                        className={`aspect-square rounded-xl text-xs font-semibold border transition-all duration-200 ${
                          isToday
                            ? "border-blue-500 ring-1 ring-blue-500/40 bg-zinc-800 text-white scale-[1.02]"
                            : isDark
                              ? "border-transparent text-zinc-300 hover:bg-zinc-800 hover:border-zinc-700 hover:text-white hover:scale-[1.02]"
                              : "border-transparent hover:bg-neutral-100 hover:border-neutral-200 hover:scale-[1.02]"
                        }`}
                      >
                        <div className="flex flex-col items-center justify-center h-full">
                          <span className="text-sm font-semibold">
                            {format(day, "d")}
                          </span>

                          <div className="flex gap-1 mt-1">
                            {hasJournalEntry(day) && (
                              <div className="size-1.5 rounded-full bg-green-500" />
                            )}

                            {hasTodoItems(day) && (
                              <div className="size-1.5 rounded-full bg-orange-500" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* SIDEBAR */}
          <div className="lg:col-span-3 space-y-4">
            <Card
              className={`border ${
                isDark ? "bg-zinc-900 border-zinc-800" : ""
              }`}
            >
              <CardContent className="p-5">
                <h3 className="font-semibold mb-4">
                  This Month Snapshot
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      Last Entry
                    </span>

                    <span>
                      {latestEntryDate
                        ? format(
                            new Date(latestEntryDate),
                            "dd MMM",
                          )
                        : "-"}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      Focus Days
                    </span>
                    <span>{focusDays}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      Planned
                    </span>
                    <span>{datesWithTodos.length}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      Completion
                    </span>
                    <span>{completionRate}%</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <h3 className="font-semibold mb-4">
                  Quick Actions
                </h3>

                <div className="space-y-3">
                  <Button
                    className="w-full"
                    onClick={() => handleDateClick(new Date())}
                  >
                    Add Today Entry
                  </Button>

                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={openLatestEntry}
                    disabled={!latestEntryDate}
                  >
                    Open Latest Entry
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <h3 className="font-semibold mb-3">
                  Reflection Prompt
                </h3>

                <p className="text-sm text-neutral-500 leading-6">
                  {reflectionPrompt}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* RECENT */}
        <Card
          className={`mb-8 border ${
            isDark ? "bg-zinc-900 border-zinc-800" : ""
          }`}
        >
          <CardContent className="p-5">
            <h3 className="font-semibold mb-4">
              Recent Activity
            </h3>

            {recentEntries.length > 0 ? (
              <div className="space-y-3">
                {recentEntries.map((date) => (
                  <button
                    key={date}
                    onClick={() =>
                      handleDateClick(new Date(date))
                    }
                    className="w-full flex items-center justify-between rounded-xl border px-4 py-3 hover:bg-neutral-50 transition"
                  >
                    <span className="font-medium">
                      {format(new Date(date), "EEEE")}
                    </span>

                    <span className="text-sm text-neutral-500">
                      {format(new Date(date), "dd MMM yyyy")}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">
                No recent entries yet.
              </p>
            )}
          </CardContent>
        </Card>

        {/* MODAL */}
        <Dialog
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
        >
          <DialogContent
            className={`!w-[95vw] !max-w-[1450px] max-h-[92vh] overflow-y-auto rounded-[28px] p-0 border shadow-2xl ${
              isDark
                ? "bg-zinc-900 border-zinc-800 text-white"
                : "bg-white"
            }`}
          >
            <DialogHeader
              className={`px-10 pt-8 pb-6 border-b ${
                isDark
                  ? "border-zinc-800"
                  : "border-neutral-200"
              }`}
            >
              <div className="flex items-start justify-between gap-6">
                <div>
                  <DialogTitle className="text-[40px] font-semibold tracking-tight">
                    {selectedDate &&
                      format(
                        selectedDate,
                        "EEEE, MMMM d, yyyy",
                      )}
                  </DialogTitle>
                </div>

                {hasExistingEntry && (
                  <Button
                    variant="outline"
                    onClick={() => setIsEditMode(!isEditMode)}
                  >
                    <Edit className="size-4 mr-2" />
                    {isEditMode ? "View" : "Edit"}
                  </Button>
                )}
              </div>
            </DialogHeader>

            <div className="grid grid-cols-1 lg:grid-cols-10 min-h-[620px]">
              <div className="lg:col-span-7 px-10 py-8 border-r">
                {isEditMode ? (
                  <textarea
                    value={journalText}
                    onChange={(e) =>
                      setJournalText(e.target.value)
                    }
                    className={`w-full min-h-[500px] rounded-3xl border px-6 py-5 resize-none ${
                      isDark
                        ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
                        : "bg-slate-50"
                    }`}
                  />
                ) : (
                  <div
                    className={`w-full min-h-[500px] rounded-3xl border px-6 py-5 whitespace-pre-wrap ${
                      isDark
                        ? "bg-zinc-950 border-zinc-700 text-zinc-100"
                        : "bg-slate-50"
                    }`}
                  >
                    {journalText || "No journal entry yet."}
                  </div>
                )}
              </div>

              <div className="lg:col-span-3 px-8 py-8">
                <h3 className="font-semibold mb-4">
                  Plan Items
                </h3>

                <div className="space-y-3 mb-5">
                  {todoList.map((todo) => (
                    <div
                      key={todo.id}
                      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
                        isDark
                          ? "bg-zinc-950 border-zinc-800"
                          : "bg-white"
                      }`}
                    >
                      <button
                        onClick={() =>
                          toggleTodoItem(dateStr, todo.id)
                        }
                      >
                        <Check className="size-4" />
                      </button>

                      <span className="flex-1 text-sm">
                        {todo.text}
                      </span>

                      <button
                        onClick={() =>
                          deleteTodoItem(dateStr, todo.id)
                        }
                      >
                        <X className="size-4 text-red-500" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    value={newTodoText}
                    onChange={(e) =>
                      setNewTodoText(e.target.value)
                    }
                    placeholder="Add task..."
                    className={`flex-1 h-11 rounded-2xl border px-4 ${
                      isDark
                        ? "bg-zinc-950 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
                        : "bg-white"
                    }`}
                  />

                  <Button onClick={handleAddTodo}>
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>
            </div>

            <div
              className={`border-t px-10 py-5 flex gap-3 ${
                isDark
                  ? "border-zinc-800"
                  : "border-neutral-200"
              }`}
            >
              <Button className="flex-1" onClick={handleSave}>
                Save Entry
              </Button>

              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}