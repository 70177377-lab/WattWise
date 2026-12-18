import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import DashboardLayout from './layouts/DashboardLayout';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import AnalyticsPage from './pages/AnalyticsPage';
import CalculatorPage from './pages/CalculatorPage';
import AssistantPage from './pages/AssistantPage';
import AppliancesPage from './pages/AppliancesPage';
import RecommendationsPage from './pages/RecommendationsPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import DetectivePage from './pages/DetectivePage';
import PlannerPage from './pages/PlannerPage';
import SimulatorPage from './pages/SimulatorPage';
import ApplianceHealthPage from './pages/ApplianceHealthPage';
import CoachPage from './pages/CoachPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm font-medium">
          <span className="h-3 w-3 animate-ping rounded-full bg-emerald-500" />
          Loading WattWise...
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <AuthPage initialMode="login" />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <AuthPage initialMode="register" />
                </PublicOnlyRoute>
              }
            />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="detective" element={<DetectivePage />} />
              <Route path="planner" element={<PlannerPage />} />
              <Route path="simulator" element={<SimulatorPage />} />
              <Route path="appliance-health" element={<ApplianceHealthPage />} />
              <Route path="coach" element={<CoachPage />} />
              <Route path="calculator" element={<CalculatorPage />} />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="appliances" element={<AppliancesPage />} />
              <Route path="recommendations" element={<RecommendationsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
