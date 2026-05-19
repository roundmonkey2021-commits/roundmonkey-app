// RoutineTracker.tsx
// V5 Analytics Version
import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  Edit2,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  X,
} from "lucide-react";

import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent } from "./ui/card";

import { useTheme } from "../hooks/useTheme";
import { useRoutines } from "../hooks/useRoutines";

type ViewMode = "daily" | "weekly" | "monthly";

export function RoutineTracker() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const {
    routines,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    setRoutineStatus,
    deduplicateRoutines,
  } = useRoutines();

  const [viewMode, setViewMode] = useState<ViewMode>("daily");

  const [currentDate, setCurrentDate] = useState(new Date());

  const [isAdding, setIsAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(
    null,
  );

  const [isEditMode, setIsEditMode] = useState(false);

  const [selectedColumn, setSelectedColumn] = useState<
    string | null
  >(null);

  const [selectedRow, setSelectedRow] = useState<string | null>(
    null,
  );

  const [formData, setFormData] = useState({
    block: "",
    timeSlot: "",
    intent: "",
  });

  useEffect(() => {
    deduplicateRoutines();
  }, [deduplicateRoutines]);

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const getDaysInMonth = () => {
    const y = currentDate.getFullYear();
    const m = currentDate.getMonth();

    const lastDay = new Date(y, m + 1, 0).getDate();

    const arr = [];

    for (let i = 1; i <= lastDay; i++) {
      const d = new Date(y, m, i);

      arr.push({
        date: i,
        dateStr: d.toISOString().split("T")[0],
        dayName: d.toLocaleDateString("en-US", {
          weekday: "short",
        })[0],
        isToday: d.toDateString() === new Date().toDateString(),
      });
    }

    return arr;
  };

  const days = getDaysInMonth();

  const parseTimeSlot = (slot: string) => {
    const m = slot.match(/(\d{1,2}):(\d{2})/);
    if (!m) return 9999;

    return parseInt(m[1]) * 60 + parseInt(m[2]);
  };

  const sortedRoutines = [...routines].sort(
    (a, b) =>
      parseTimeSlot(a.timeSlot) - parseTimeSlot(b.timeSlot),
  );

  const getScore = (status?: string) => {
    if (status === "done") return 1;
    if (status === "partial") return 0.5;
    return 0;
  };

  const calcRoutineRange = (routine: any, dates: string[]) => {
    if (!dates.length) return 0;

    const total = dates.reduce(
      (sum, d) => sum + getScore(routine.completedDates?.[d]),
      0,
    );

    return Math.round((total / dates.length) * 100);
  };

  const calcDailyAdherence = (dateStr: string) => {
    if (!routines.length) return 0;

    const total = routines.reduce(
      (sum, r) => sum + getScore(r.completedDates?.[dateStr]),
      0,
    );

    return Math.round((total / routines.length) * 100);
  };

  const monthAdherence =
    days.length && routines.length
      ? Math.round(
          days.reduce(
            (sum, d) => sum + calcDailyAdherence(d.dateStr),
            0,
          ) / days.length,
        )
      : 0;

  const bestRoutine = sortedRoutines.length
    ? sortedRoutines.reduce((best, curr) =>
        calcRoutineRange(
          curr,
          days.map((d) => d.dateStr),
        ) >
        calcRoutineRange(
          best,
          days.map((d) => d.dateStr),
        )
          ? curr
          : best,
      )
    : null;

  const worstRoutine = sortedRoutines.length
    ? sortedRoutines.reduce((worst, curr) =>
        calcRoutineRange(
          curr,
          days.map((d) => d.dateStr),
        ) <
        calcRoutineRange(
          worst,
          days.map((d) => d.dateStr),
        )
          ? curr
          : worst,
      )
    : null;

  const goPrev = () =>
    setCurrentDate(
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - 1,
        1,
      ),
    );

  const goNext = () =>
    setCurrentDate(
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + 1,
        1,
      ),
    );

  const handleSubmit = () => {
    if (
      !formData.block.trim() ||
      !formData.timeSlot.trim() ||
      !formData.intent.trim()
    )
      return;

    if (editingId) {
      updateRoutine(
        editingId,
        formData.block,
        formData.timeSlot,
        formData.intent,
      );
    } else {
      addRoutine(
        formData.block,
        formData.timeSlot,
        formData.intent,
      );
    }

    setEditingId(null);
    setIsAdding(false);

    setFormData({
      block: "",
      timeSlot: "",
      intent: "",
    });
  };

  const handleEdit = (r: any) => {
    setEditingId(r.id);
    setIsAdding(true);

    setFormData({
      block: r.block,
      timeSlot: r.timeSlot,
      intent: r.intent,
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setIsAdding(false);

    setFormData({
      block: "",
      timeSlot: "",
      intent: "",
    });
  };

  // WEEK BUCKETS
  const weekBuckets = useMemo(() => {
    const chunks = [];
    let start = 0;

    while (start < days.length) {
      chunks.push(days.slice(start, start + 7));
      start += 7;
    }

    return chunks;
  }, [currentDate]);

  // LAST 6 MONTHS
  const last6Months = useMemo(() => {
    const arr = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() - i,
        1,
      );

      arr.push(d);
    }

    return arr;
  }, [currentDate]);

  return (
    <div
      className={`min-h-screen ${
        isDark ? "bg-zinc-950" : "bg-neutral-50"
      }`}
    >
      {/* shifted left + wider */}
      <div className="max-w-[1500px] mx-auto px-4 py-8">
        {/* HEADER */}
        <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">
              Routine Tracker
            </h1>

            <p className="mt-2 text-neutral-500">
              Build consistency. Compound discipline.
            </p>

            <div className="mt-2 text-sm text-neutral-400">
              {monthName}
            </div>
          </div>

          <div className="flex gap-3 flex-wrap">
            <Button
              variant="outline"
              onClick={() => setCurrentDate(new Date())}
            >
              Today
            </Button>

            <Button
              variant={isEditMode ? "default" : "outline"}
              onClick={() => setIsEditMode(!isEditMode)}
            >
              <Edit2 className="size-4 mr-2" />
              {isEditMode ? "Done" : "Edit"}
            </Button>

            <Button onClick={() => setIsAdding(true)}>
              <Plus className="size-4 mr-2" />
              Add Routine
            </Button>
          </div>
        </div>

        {/* FORM */}
        {isAdding && (
          <Card className="mb-6 rounded-3xl">
            <CardContent className="p-6">
              <h3 className="font-semibold mb-5">
                {editingId ? "Edit Routine" : "Add Routine"}
              </h3>

              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <Label>Block</Label>
                  <Input
                    value={formData.block}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        block: e.target.value,
                      }))
                    }
                    placeholder="e.g. Morning Start"
                  />
                </div>

                <div>
                  <Label>Time Slot</Label>
                  <Input
                    value={formData.timeSlot}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        timeSlot: e.target.value,
                      }))
                    }
                    placeholder="e.g. 4:30–5:00"
                  />
                </div>

                <div>
                  <Label>Intent</Label>
                  <Input
                    value={formData.intent}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        intent: e.target.value,
                      }))
                    }
                    placeholder="e.g. Wake & freshen"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-5">
                <Button onClick={handleSubmit}>
                  {editingId ? "Update" : "Add"}
                </Button>

                <Button
                  variant="outline"
                  onClick={handleCancel}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* METRICS */}
        {routines.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-neutral-500">
                  Month Adherence
                </p>
                <h3 className="text-2xl font-bold mt-2">
                  {monthAdherence}%
                </h3>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-neutral-500">
                  Active Routines
                </p>
                <h3 className="text-2xl font-bold mt-2">
                  {routines.length}
                </h3>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-neutral-500">
                  Best Routine
                </p>
                <h3 className="text-sm font-semibold mt-2">
                  {bestRoutine?.block || "-"}
                </h3>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-neutral-500">
                  Needs Focus
                </p>
                <h3 className="text-sm font-semibold mt-2">
                  {worstRoutine?.block || "-"}
                </h3>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TABS */}
        {routines.length > 0 && (
          <div className="mb-6 rounded-2xl border p-1 flex gap-1 w-full md:w-[420px]">
            {["Daily", "Weekly", "Monthly"].map((tab) => {
              const key = tab.toLowerCase();

              return (
                <button
                  key={tab}
                  onClick={() => setViewMode(key as ViewMode)}
                  className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition ${
                    viewMode === key
                      ? "bg-black text-white"
                      : "text-neutral-500 hover:bg-neutral-50"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        )}

        {/* EMPTY */}
        {routines.length === 0 ? (
          <Card className="rounded-3xl">
            <CardContent className="p-14 text-center">
              <CalendarIcon className="size-12 mx-auto mb-4 text-neutral-300" />
              <h3 className="text-xl font-semibold">
                No routines yet
              </h3>
              <p className="text-neutral-500 mt-2">
                Add your first routine.
              </p>

              <Button
                className="mt-5"
                onClick={() => setIsAdding(true)}
              >
                Add Routine
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card
            className={`rounded-3xl overflow-hidden border ${
              isDark ? "bg-zinc-900 border-zinc-800" : ""
            }`}
          >
            <CardContent className="p-0">
              {/* MONTH NAV */}
              <div className="flex items-center justify-between px-6 py-5 border-b">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goPrev}
                >
                  <ChevronLeft className="size-4" />
                </Button>

                <h3 className="font-semibold text-lg">
                  {monthName}
                </h3>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goNext}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>

              {/* DAILY */}
              {viewMode === "daily" && (
                <div className="overflow-x-auto">
                  <table
                    className="w-full"
                    style={{ minWidth: "1180px" }}
                  >
                    <thead
                      className={`border-b ${
                        isDark
                          ? "bg-zinc-950 border-zinc-800"
                          : "bg-neutral-50"
                      }`}
                    >
                      <tr>
                        <th
                          className={`text-left px-3 py-3 text-xs font-semibold sticky left-0 z-10 ${
                            isDark
                              ? "bg-zinc-950"
                              : "bg-neutral-50"
                          }`}
                        >
                          Block
                        </th>

                        <th className="text-left px-3 py-3 text-xs font-semibold">
                          Time
                        </th>

                        <th className="text-left px-3 py-3 text-xs font-semibold">
                          Intent
                        </th>

                        {days.map((day) => (
                          <th
                            key={day.date}
                            className={`text-center px-0.5 py-1 text-[11px] ${
                              selectedColumn === day.dateStr
                                ? isDark
                                  ? "bg-zinc-800"
                                  : "bg-neutral-100"
                                : !selectedColumn && day.isToday
                                  ? isDark
                                    ? "bg-blue-500/5"
                                    : "bg-blue-50"
                                  : ""
                            }`}
                          >
                            <div>
                              <div>{day.date}</div>
                              <div className="text-neutral-400 text-[10px]">
                                {day.dayName}
                              </div>
                            </div>
                          </th>
                        ))}

                        <th className="text-center px-3 py-2 text-xs font-semibold">
                          %
                        </th>

                        {isEditMode && (
                          <th className="text-center px-3 py-2 text-xs font-semibold">
                            Actions
                          </th>
                        )}
                      </tr>
                    </thead>

                    <tbody>
                      {sortedRoutines.map((routine) => (
                        <tr
                          key={routine.id}
                          className={`transition ${
                            selectedRow === routine.id
                              ? isDark
                                ? "bg-zinc-800"
                                : "bg-neutral-50"
                              : isDark
                                ? "hover:bg-zinc-800/60"
                                : "hover:bg-neutral-50"
                          }`}
                        >
                          <td
                            className={`px-3 py-2.5 text-sm font-medium sticky left-0 z-10 ${
                              isDark
                                ? "bg-zinc-900 text-white"
                                : "bg-white"
                            }`}
                          >
                            {routine.block}
                          </td>

                          <td className="px-3 py-2 text-sm text-neutral-500">
                            {routine.timeSlot}
                          </td>

                          <td className="px-4 py-3 text-sm text-neutral-500">
                            {routine.intent}
                          </td>

                          {days.map((day) => {
                            const status =
                              routine.completedDates?.[
                                day.dateStr
                              ];

                            return (
                              <td
                                key={day.date}
                                className={`px-0.5 py-1 text-center ${
                                  selectedColumn === day.dateStr
                                    ? isDark
                                      ? "bg-zinc-800"
                                      : "bg-neutral-100"
                                    : !selectedColumn &&
                                        day.isToday
                                      ? isDark
                                        ? "bg-blue-500/5"
                                        : "bg-blue-50"
                                      : ""
                                }`}
                              >
                                <button
                                  onClick={() => {
                                    setSelectedColumn(
                                      day.dateStr,
                                    );

                                    setSelectedRow(routine.id);

                                    setRoutineStatus(
                                      routine.id,
                                      day.dateStr,
                                      status === "done"
                                        ? "partial"
                                        : status === "partial"
                                          ? "not-done"
                                          : "done",
                                    );
                                  }}
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center mx-auto ${
                                    status === "done"
                                      ? "bg-emerald-500 border-emerald-500 text-white"
                                      : status === "partial"
                                        ? "bg-amber-500 border-amber-500 text-white"
                                        : status === "not-done"
                                          ? "bg-red-500 border-red-500 text-white"
                                          : isDark
                                            ? "border-zinc-600 hover:border-zinc-400"
                                            : "border-neutral-200"
                                  }`}
                                >
                                  {status === "done" && (
                                    <Check className="size-3" />
                                  )}

                                  {status === "partial" && (
                                    <Circle className="size-2 fill-white" />
                                  )}

                                  {status === "not-done" && (
                                    <X className="size-3" />
                                  )}
                                </button>
                              </td>
                            );
                          })}

                          <td className="px-3 py-2 text-center text-sm font-semibold">
                            {calcRoutineRange(
                              routine,
                              days.map((d) => d.dateStr),
                            )}
                            %
                          </td>

                          {isEditMode && (
                            <td className="px-3 py-2">
                              <div className="flex gap-2 justify-center">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleEdit(routine)
                                  }
                                >
                                  <Edit2 className="size-3" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    deleteRoutine(routine.id)
                                  }
                                >
                                  <Trash2 className="size-3 text-red-500" />
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                      <tr
                        className={`font-semibold border-t ${
                          isDark
                            ? "bg-zinc-900 border-zinc-800"
                            : "bg-neutral-50"
                        }`}
                      >
                        <td
                          className={`px-3 py-3 text-sm sticky left-0 z-10 ${
                            isDark
                              ? "bg-zinc-900"
                              : "bg-neutral-50"
                          }`}
                        >
                          Overall
                        </td>

                        <td></td>
                        <td></td>

                        {days.map((day) => (
                          <td
                            key={day.date}
                            className={`text-center text-sm ${
                              day.isToday
                                ? isDark
                                  ? "bg-zinc-800"
                                  : "bg-blue-50"
                                : ""
                            }`}
                          >
                            {calcDailyAdherence(day.dateStr)}%
                          </td>
                        ))}

                        <td className="text-center text-sm">
                          {monthAdherence}%
                        </td>

                        {isEditMode && <td></td>}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* WEEKLY */}
              {viewMode === "weekly" && (
                <div className="max-w-[1180px] mx-auto overflow-x-auto">
                  <table className="w-full">
                    <thead
                      className={`border-b ${
                        isDark
                          ? "bg-zinc-950 border-zinc-800"
                          : "bg-neutral-50"
                      }`}
                    >
                      <tr>
                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Block
                        </th>

                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Time
                        </th>

                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Intent
                        </th>

                        {weekBuckets.map((week, i) => (
                          <th
                            key={i}
                            className="text-center px-4 py-3 text-xs font-semibold"
                          >
                            <div>Week {i + 1}</div>
                            <div className="text-neutral-400 mt-1">
                              {week[0].date}-
                              {week[week.length - 1].date}
                            </div>
                          </th>
                        ))}

                        <th className="text-center px-4 py-3 text-xs font-semibold">
                          Avg %
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortedRoutines.map((routine) => (
                        <tr
                          key={routine.id}
                          className={`border-b transition ${
                            isDark
                              ? "border-zinc-800 hover:bg-zinc-800/60"
                              : "hover:bg-neutral-50"
                          }`}
                        >
                          <td className="px-4 py-3 text-sm font-medium">
                            {routine.block}
                          </td>

                          <td className="px-4 py-3 text-sm text-neutral-500">
                            {routine.timeSlot}
                          </td>

                          <td className="px-4 py-3 text-sm text-neutral-500">
                            {routine.intent}
                          </td>

                          {weekBuckets.map((week, i) => (
                            <td
                              key={i}
                              className="px-4 py-3 text-center text-sm"
                            >
                              {calcRoutineRange(
                                routine,
                                week.map((d) => d.dateStr),
                              )}
                              %
                            </td>
                          ))}

                          <td className="px-4 py-3 text-center text-sm font-semibold">
                            {calcRoutineRange(
                              routine,
                              days.map((d) => d.dateStr),
                            )}
                            %
                          </td>
                        </tr>
                      ))}

                      <tr
                        className={`font-semibold ${
                          isDark
                            ? "bg-zinc-950"
                            : "bg-neutral-50"
                        }`}
                      >
                        <td className="px-4 py-3 text-sm">
                          Overall
                        </td>

                        <td></td>
                        <td></td>

                        {weekBuckets.map((week, i) => (
                          <td
                            key={i}
                            className="px-4 py-3 text-center text-sm"
                          >
                            {Math.round(
                              week.reduce(
                                (sum, d) =>
                                  sum +
                                  calcDailyAdherence(d.dateStr),
                                0,
                              ) / week.length,
                            )}
                            %
                          </td>
                        ))}

                        <td className="px-4 py-3 text-center text-sm">
                          {monthAdherence}%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
              {/* MONTHLY */}
              {viewMode === "monthly" && (
                <div className="max-w-[1180px] mx-auto overflow-x-auto">
                  <table className="w-full">
                    <thead
                      className={`border-b ${
                        isDark
                          ? "bg-zinc-950 border-zinc-800"
                          : "bg-neutral-50"
                      }`}
                    >
                      <tr>
                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Block
                        </th>

                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Time
                        </th>

                        <th className="text-left px-4 py-3 text-xs font-semibold">
                          Intent
                        </th>

                        {last6Months.map((m, i) => (
                          <th
                            key={i}
                            className="text-center px-4 py-3 text-xs font-semibold"
                          >
                            {m.toLocaleDateString("en-US", {
                              month: "short",
                            })}
                          </th>
                        ))}

                        <th className="text-center px-4 py-3 text-xs font-semibold">
                          Avg %
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortedRoutines.map((routine) => (
                        <tr
                          key={routine.id}
                          className={`border-b transition ${
                            isDark
                              ? "border-zinc-800 hover:bg-zinc-800/60"
                              : "hover:bg-neutral-50"
                          }`}
                        >
                          <td className="px-4 py-3 text-sm font-medium">
                            {routine.block}
                          </td>

                          <td className="px-4 py-3 text-sm text-neutral-500">
                            {routine.timeSlot}
                          </td>

                          <td className="px-4 py-3 text-sm text-neutral-500">
                            {routine.intent}
                          </td>

                          {last6Months.map((m, i) => {
                            const year = m.getFullYear();
                            const month = m.getMonth();
                            const last = new Date(
                              year,
                              month + 1,
                              0,
                            ).getDate();

                            const dates = [];

                            for (let d = 1; d <= last; d++) {
                              dates.push(
                                new Date(year, month, d)
                                  .toISOString()
                                  .split("T")[0],
                              );
                            }

                            return (
                              <td
                                key={i}
                                className="px-4 py-3 text-center text-sm"
                              >
                                {calcRoutineRange(
                                  routine,
                                  dates,
                                )}
                                %
                              </td>
                            );
                          })}

                          <td className="px-4 py-3 text-center text-sm font-semibold">
                            —
                          </td>
                        </tr>
                      ))}

                      <tr
                        className={`font-semibold ${
                          isDark
                            ? "bg-zinc-950"
                            : "bg-neutral-50"
                        }`}
                      >
                        <td className="px-4 py-3 text-sm">
                          Overall
                        </td>

                        <td></td>
                        <td></td>

                        {last6Months.map((_, i) => (
                          <td
                            key={i}
                            className="px-4 py-3 text-center text-sm"
                          >
                            —
                          </td>
                        ))}

                        <td className="px-4 py-3 text-center text-sm">
                          —
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}