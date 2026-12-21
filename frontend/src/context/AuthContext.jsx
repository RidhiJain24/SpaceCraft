import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authApi } from "../lib/api";

const AuthContext = createContext(null);

function hasSessionHint() {
  return document.cookie
    .split(";")
    .some((part) => part.trim() === "spacecraft_studio_hint=1");
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const pendingLogoutRef = useRef(false);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    if (!hasSessionHint()) {
      setUser(null);
      setStatus("unauthenticated");
      return undefined;
    }

    let active = true;

    authApi
      .me()
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setStatus("unauthenticated");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setStatus("unauthenticated");
    };

    window.addEventListener("spacecraft:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("spacecraft:unauthorized", handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const register = useCallback(async (details) => {
    const data = await authApi.register(details);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      if (error?.status !== 401) throw error;
    }

    pendingLogoutRef.current = true;
    navigate("/", { replace: true });
  }, [navigate]);

  useLayoutEffect(() => {
    if (pendingLogoutRef.current && location.pathname === "/") {
      pendingLogoutRef.current = false;
      setUser(null);
      setStatus("unauthenticated");
    }
  }, [location.key, location.pathname]);

  const value = useMemo(
    () => ({ user, status, login, register, logout }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
