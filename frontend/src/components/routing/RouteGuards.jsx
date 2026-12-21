import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import PageLoader from "../ui/PageLoader";

function getReturnPath(state) {
  const from = state?.from;
  if (!from || typeof from.pathname !== "string") return "/dashboard";
  if (!from.pathname.startsWith("/")) return "/dashboard";

  return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
}

export default function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader />;
  }

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}

export function PublicOnlyRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <PageLoader label="Checking your session…" />;
  }

  if (status === "authenticated") {
    return <Navigate to={getReturnPath(location.state)} replace />;
  }

  return children;
}
