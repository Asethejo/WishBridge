import { Navigate } from "react-router-dom";

// Verification now uses a 6-digit code entered on the dashboard. Old links redirect there.
export default function VerifyEmail() {
  return <Navigate to="/dashboard" replace />;
}
