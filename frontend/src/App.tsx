import { createContext, useContext, useState, type ReactNode } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Discover from "./pages/Discover";
import WishDetail from "./pages/WishDetail";
import CreateWish from "./pages/CreateWish";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyEmail from "./pages/VerifyEmail";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import { currentUser, clearSession } from "./lib/api";

export type SessionUser = { role: string; full_name: string } | null;
type AuthValue = { user: SessionUser; setUser: (u: SessionUser) => void; logout: () => void };

const AuthCtx = createContext<AuthValue>({ user: null, setUser: () => {}, logout: () => {} });
export const useAuth = () => useContext(AuthCtx);

function Guard({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  const allowed =
    !roles ||
    roles.includes(user.role) ||
    (user.role === "both" && roles.some((r) => r === "creator" || r === "donor"));
  if (!allowed) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  const [user, setUserState] = useState<SessionUser>(currentUser());
  const logout = () => {
    clearSession();
    setUserState(null);
  };
  return (
    <AuthCtx.Provider value={{ user, setUser: setUserState, logout }}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="terms" element={<Terms />} />
          <Route path="discover" element={<Discover />} />
          <Route path="wishes/:id" element={<WishDetail />} />
          <Route path="create" element={<Guard roles={["creator"]}><CreateWish /></Guard>} />
          <Route path="dashboard" element={<Guard><Dashboard /></Guard>} />
          <Route path="admin" element={<Guard roles={["admin"]}><Admin /></Guard>} />
          <Route path="*" element={<Landing />} />
        </Route>
      </Routes>
    </AuthCtx.Provider>
  );
}
