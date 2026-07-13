import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Star, FileText, ImageIcon } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { supabase } from "../lib/supabase";

interface SessionSummary {
  observations: number;
  charts: number;
  starred: boolean;
}

export function MarketSessions() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [sessions, setSessions] = useState<Record<string, SessionSummary>>({});
  const [loading, setLoading] = useState(false);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    return { daysInMonth, startingDayOfWeek };
  };

  const formatDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    async function fetchCalendarData() {
      setLoading(true);
      try {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const startDate = `${year}-${String(month + 1).padStart(2, "0")}-01`;
        const lastDay = new Date(year, month + 1, 0).getDate();
        const endDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setSessions({});
          return;
        }

        // Fetch all sessions for the month
        const { data: marketSessions, error: sessionsError } = await supabase
          .from("market_sessions")
          .select("id, session_date")
          .eq("user_id", user.id)
          .gte("session_date", startDate)
          .lte("session_date", endDate);

        if (sessionsError) {
          console.error("[MarketSessions] Error fetching sessions:", sessionsError);
          setSessions({});
          return;
        }

        if (!marketSessions || marketSessions.length === 0) {
          setSessions({});
          return;
        }

        const sessionIds = marketSessions.map((s) => s.id);

        // Fetch observations for all sessions
        const { data: observations, error: obsError } = await supabase
          .from("trade_observations")
          .select("id, session_id, worth_revisiting")
          .in("session_id", sessionIds);

        if (obsError) {
          console.error("[MarketSessions] Error fetching observations:", obsError);
        }

        const obsData = observations || [];
        const obsIds = obsData.map((o) => o.id);

        // Fetch charts for all observations
        let chartsData: { trade_observation_id: string }[] = [];
        if (obsIds.length > 0) {
          const { data: charts, error: chartsError } = await supabase
            .from("trade_observation_charts")
            .select("trade_observation_id")
            .in("trade_observation_id", obsIds);

          if (chartsError) {
            console.error("[MarketSessions] Error fetching charts:", chartsError);
          } else {
            chartsData = charts || [];
          }
        }

        // Build per-session summaries
        const result: Record<string, SessionSummary> = {};

        for (const ms of marketSessions) {
          const sessionObs = obsData.filter((o) => o.session_id === ms.id);
          const obsCount = sessionObs.length;
          const chartCount = chartsData.filter((ch) =>
            sessionObs.some((o) => o.id === ch.trade_observation_id)
          ).length;
          const starred = sessionObs.some((o) => o.worth_revisiting === true);

          if (obsCount > 0 || chartCount > 0 || starred) {
            result[ms.session_date] = {
              observations: obsCount,
              charts: chartCount,
              starred,
            };
          } else {
            // Session exists but has no data — still mark it so day cell shows as a session
            result[ms.session_date] = { observations: 0, charts: 0, starred: false };
          }
        }

        setSessions(result);
      } catch (err) {
        console.error("[MarketSessions] Unexpected error:", err);
        setSessions({});
      } finally {
        setLoading(false);
      }
    }

    fetchCalendarData();
  }, [currentMonth]);

  const handleDateClick = (day: number) => {
    const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    setSelectedDate(date);
    const dateKey = formatDateKey(date);
    navigate(`/research-lab/session/${dateKey}`);
  };

  const previousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentMonth);

  const monthName = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const today = new Date();
  const todayKey = formatDateKey(today);

  // Month summary computed from real data
  // Only count sessions that have actual content (not empty auto-created rows)
  const totalSessions = Object.values(sessions).filter(
    (s) => s.observations > 0 || s.charts > 0 || s.starred
  ).length;
  const totalObservations = Object.values(sessions).reduce((sum, s) => sum + s.observations, 0);
  const totalCharts = Object.values(sessions).reduce((sum, s) => sum + s.charts, 0);
  const totalStarred = Object.values(sessions).filter((s) => s.starred).length;

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
      <div className="mx-auto max-w-7xl px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1
            className={`text-3xl font-bold tracking-tight ${isDark ? "text-white" : "text-neutral-900"}`}
          >
            Market Sessions
          </h1>
          <p className={`mt-2 text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
            Review and analyze your market observations and trade ideas.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar Section */}
          <div className="lg:col-span-2">
            <div
              className={`rounded-2xl border p-6 shadow-sm ${
                isDark
                  ? "bg-zinc-950 border-zinc-800"
                  : "bg-white border-neutral-200"
              }`}
            >
              {/* Calendar Header */}
              <div className="flex items-center justify-between mb-6">
                <h2
                  className={`text-lg font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}
                >
                  {monthName}
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={previousMonth}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    Previous
                  </button>
                  <button
                    onClick={nextMonth}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      isDark
                        ? "bg-zinc-900 text-white hover:bg-zinc-800"
                        : "bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-2">
                {/* Weekday Headers */}
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div
                    key={day}
                    className={`text-center text-xs font-medium py-2 ${
                      isDark ? "text-zinc-500" : "text-neutral-500"
                    }`}
                  >
                    {day}
                  </div>
                ))}

                {/* Empty cells for days before month starts */}
                {Array.from({ length: startingDayOfWeek }).map((_, index) => (
                  <div key={`empty-${index}`} />
                ))}

                {/* Calendar days */}
                {Array.from({ length: daysInMonth }).map((_, index) => {
                  const day = index + 1;
                  const date = new Date(
                    currentMonth.getFullYear(),
                    currentMonth.getMonth(),
                    day
                  );
                  const dateKey = formatDateKey(date);
                  const sessionData = sessions[dateKey];
                  const hasData = sessionData && (sessionData.observations > 0 || sessionData.charts > 0 || sessionData.starred);
                  const isToday = dateKey === todayKey;

                  return (
                    <button
                      key={day}
                      onClick={() => handleDateClick(day)}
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
                        {day}
                      </div>

                      {sessionData && (
                        <div className="mt-1 space-y-0.5">
                          {sessionData.starred && (
                            <Star
                              className="size-3 text-amber-500 fill-amber-500"
                              strokeWidth={2}
                            />
                          )}
                          {sessionData.observations > 0 && (
                            <div className="flex items-center gap-1">
                              <FileText className={`size-2.5 ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                              <span className={`text-[10px] ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                                {sessionData.observations} Obs
                              </span>
                            </div>
                          )}
                          {sessionData.charts > 0 && (
                            <div className="flex items-center gap-1">
                              <ImageIcon className={`size-2.5 ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                              <span className={`text-[10px] ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                                {sessionData.charts} Charts
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {loading && (
                <p className={`text-center text-xs mt-4 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
                  Loading sessions…
                </p>
              )}
            </div>
          </div>

          {/* Right Panel */}
          <div className="space-y-6">
            {/* Session Summary */}
            <div
              className={`rounded-2xl border p-6 shadow-sm ${
                isDark
                  ? "bg-zinc-950 border-zinc-800"
                  : "bg-white border-neutral-200"
              }`}
            >
              <h3
                className={`text-sm font-semibold mb-4 ${isDark ? "text-white" : "text-neutral-900"}`}
              >
                This Month
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Total Sessions
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {totalSessions}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Observations
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {totalObservations}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Charts
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {totalCharts}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                    Starred
                  </span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {totalStarred}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Tips */}
            <div
              className={`rounded-2xl border p-6 shadow-sm ${
                isDark
                  ? "bg-zinc-950 border-zinc-800"
                  : "bg-white border-neutral-200"
              }`}
            >
              <h3
                className={`text-sm font-semibold mb-3 ${isDark ? "text-white" : "text-neutral-900"}`}
              >
                Research Lab
              </h3>
              <p className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-600"} leading-relaxed`}>
                Document market observations, trade ideas, and execution patterns. Review sessions to identify edge development opportunities.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
