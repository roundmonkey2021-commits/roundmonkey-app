import { PerformanceMetricsV2 } from "./components/PerformanceMetricsV2";
import { createBrowserRouter, Navigate } from "react-router";
import { TradeJournal } from "./components/TradeJournal";
import { TradeHistory } from "./components/TradeHistory";
import { Settings } from "./components/Settings";
import { PerformanceMetrics } from "./components/PerformanceMetrics";
import { EmotionOverview } from "./components/EmotionOverview";
import { SetupOverview } from "./components/SetupOverview";
import { RoutineTracker } from "./components/RoutineTracker";
import { DailyJournal } from "./components/DailyJournal";
import { DailyJournalDay } from "./components/DailyJournalDay";
import { RoutineTrackerDay } from "./components/RoutineTrackerDay";
import { DisciplineOverview } from "./components/DisciplineOverview";
import { RoutineAnalytics } from "./components/RoutineAnalytics";
import { DailyJournalAnalytics } from "./components/DailyJournalAnalytics";
import { MarketSessions } from "./components/MarketSessions";
import { SessionWorkspace } from "./components/SessionWorkspace";
import { Dashboard } from "./components/Dashboard";
import { Layout } from "./components/Layout";
import { Login } from "./components/Login";
import ResetPassword from "./components/ResetPassword";
import { ProtectedRoute } from "./components/ProtectedRoute";


export const router = createBrowserRouter([
  {
    path: "/login",
    element: <Login />,
  },
  {
  path: "/reset-password",
  element: <ResetPassword />,
},
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <Layout>
          <Dashboard />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard/performance-metrics",
    element: (
      <ProtectedRoute>
        <Layout>
          <PerformanceMetrics />
        </Layout>
      </ProtectedRoute>
    ),
  },
    {
    path: "/dashboard/performance-metrics-v2",
    element: (
      <ProtectedRoute>
        <Layout>
          <PerformanceMetricsV2 />
        </Layout>
      </ProtectedRoute>
    ),
  },

  {
    path: "/dashboard/emotion-overview",
    element: (
      <ProtectedRoute>
        <Layout>
          <EmotionOverview />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard/discipline-overview",
    element: (
      <ProtectedRoute>
        <Layout>
          <DisciplineOverview />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard/journal-analytics",
    element: (
      <ProtectedRoute>
        <Layout>
          <DailyJournalAnalytics />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard/routine-analytics",
    element: (
      <ProtectedRoute>
        <Layout>
          <RoutineAnalytics />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/dashboard/setup-overview",
    element: (
      <ProtectedRoute>
        <Layout>
          <SetupOverview />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/routines",
    element: (
      <ProtectedRoute>
        <Layout>
          <RoutineTracker />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/daily-journal",
    element: (
      <ProtectedRoute>
        <Layout>
          <DailyJournal />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/routine-tracker/:date",
    element: (
      <ProtectedRoute>
        <Layout>
          <RoutineTrackerDay />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/daily-journal/:date",
    element: (
      <ProtectedRoute>
        <Layout>
          <DailyJournalDay />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/research-lab",
    element: (
      <ProtectedRoute>
        <Layout>
          <MarketSessions />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/research-lab/session/:date",
    element: (
      <ProtectedRoute>
        <Layout>
          <SessionWorkspace />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/journal",
    element: (
      <ProtectedRoute>
        <Layout>
          <TradeJournal />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/history",
    element: (
      <ProtectedRoute>
        <Layout>
          <TradeHistory />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/settings",
    element: (
      <ProtectedRoute>
        <Layout>
          <Settings />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/analytics",
    element: <Navigate to="/dashboard/performance-metrics" replace />,
  },
  {
    path: "*",
    element: <Navigate to="/dashboard/performance-metrics" replace />,
  },
]);