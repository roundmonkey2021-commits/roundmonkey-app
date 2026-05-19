import { createBrowserRouter, Navigate } from "react-router";
import { TradeJournal } from "./components/TradeJournal";
import { TradeHistory } from "./components/TradeHistory";
import { Settings } from "./components/Settings";
import { PerformanceMetrics } from "./components/PerformanceMetrics";
import { EmotionOverview } from "./components/EmotionOverview";
import { SetupOverview } from "./components/SetupOverview";
import { RoutineTracker } from "./components/RoutineTracker";
import { DailyJournal } from "./components/DailyJournal";
import { DisciplineOverview } from "./components/DisciplineOverview";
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
    element: <Navigate to="/dashboard/performance-metrics" replace />,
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