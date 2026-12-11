import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { ToastProvider } from "./hooks/useToast";
import { useNativeShell } from "./hooks/useNativeShell";
import { AppShell } from "./components/layout/AppShell";
import { ListSkeleton } from "./components/ui/States";
import Splash from "./pages/onboarding/Splash";
import Onboarding from "./pages/onboarding/Onboarding";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import Forgot from "./pages/auth/Forgot";
import ResetPassword from "./pages/auth/ResetPassword";
import Dashboard from "./pages/dashboard/Dashboard";

const ScamGuard = lazy(() => import("./pages/scamguard/ScamGuard"));
const VoiceShield = lazy(() => import("./pages/voiceshield/VoiceShield"));
const Deepfake = lazy(() => import("./pages/deepfake/Deepfake"));
const Family = lazy(() => import("./pages/family/Family"));
const Payments = lazy(() => import("./pages/payments/Payments"));
const PhoneAlerts = lazy(() => import("./pages/payments/PhoneAlerts"));
const Schedule = lazy(() => import("./pages/payments/Schedule"));
const Alerts = lazy(() => import("./pages/alerts/Alerts"));
const AlertDetail = lazy(() => import("./pages/alerts/AlertDetail"));
const Learn = lazy(() => import("./pages/intelligence/Learn"));
const Article = lazy(() => import("./pages/intelligence/Article"));
const History = lazy(() => import("./pages/history/History"));
const ScanDetail = lazy(() => import("./pages/history/ScanDetail"));
const Settings = lazy(() => import("./pages/settings/Settings"));
const NotificationSettings = lazy(() => import("./pages/settings/NotificationSettings"));
const CallShield = lazy(() => import("./pages/calls/CallShield"));
const MeetingShield = lazy(() => import("./pages/meeting/MeetingShield"));
const PhotoCheck = lazy(() => import("./pages/photo/PhotoCheck"));
const LinkCheck = lazy(() => import("./pages/qr/LinkCheck"));
const Assistant = lazy(() => import("./pages/assistant/Assistant"));
const AppSafety = lazy(() => import("./pages/apps/AppSafety"));

function RequireAuth({ children }: { children: ReactNode }) {
  const { ready, user, recovery } = useAuth();
  const loc = useLocation();
  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/auth/login" replace state={{ from: loc.pathname }} />;
  if (recovery) return <Navigate to="/auth/reset" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { ready, user, recovery } = useAuth();
  if (!ready) return <Splash />;
  if (user && !recovery) return <Navigate to="/home" replace />;
  return <>{children}</>;
}

function Shell() {
  useNativeShell();
  return <Outlet />;
}

const Fallback = () => <div className="mx-auto max-w-xl px-5 pt-24"><ListSkeleton rows={4} /></div>;

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Suspense fallback={<Fallback />}>
            <Routes>
              <Route element={<Shell />}>
                <Route path="/" element={<Splash />} />
                <Route path="/welcome" element={<GuestOnly><Onboarding /></GuestOnly>} />
                <Route path="/auth/login" element={<GuestOnly><Login /></GuestOnly>} />
                <Route path="/auth/signup" element={<GuestOnly><Signup /></GuestOnly>} />
                <Route path="/auth/forgot" element={<GuestOnly><Forgot /></GuestOnly>} />
                <Route path="/auth/reset" element={<ResetPassword />} />
                <Route element={<RequireAuth><AppShell /></RequireAuth>}>
                  <Route path="/home" element={<Dashboard />} />
                  <Route path="/scamguard" element={<ScamGuard />} />
                  <Route path="/calls" element={<CallShield />} />
                  <Route path="/meeting" element={<MeetingShield />} />
                  <Route path="/voiceshield" element={<VoiceShield />} />
                  <Route path="/deepfake" element={<Deepfake />} />
                  <Route path="/photo" element={<PhotoCheck />} />
                  <Route path="/qr" element={<LinkCheck />} />
                  <Route path="/assistant" element={<Assistant />} />
                  <Route path="/apps" element={<AppSafety />} />
                  <Route path="/family" element={<Family />} />
                  <Route path="/payments" element={<Payments />} />
                  <Route path="/phone-alerts" element={<PhoneAlerts />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/alerts" element={<Alerts />} />
                  <Route path="/alerts/:id" element={<AlertDetail />} />
                  <Route path="/learn" element={<Learn />} />
                  <Route path="/learn/:slug" element={<Article />} />
                  <Route path="/history" element={<History />} />
                  <Route path="/history/:id" element={<ScanDetail />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/notifications" element={<NotificationSettings />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
