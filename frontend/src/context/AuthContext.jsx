import { createContext, useContext, useMemo, useState } from "react";
import { SESSION_KEY } from "../api/client";

const AuthContext = createContext(null);

function readSession() {
  const stored = window.localStorage.getItem(SESSION_KEY);

  if (!stored) {
    return null;
  }

  try {
    return JSON.parse(stored);
  } catch (error) {
    window.localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(readSession);

  function setSession(nextSession) {
    setSessionState(nextSession);

    if (nextSession) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      return;
    }

    window.localStorage.removeItem(SESSION_KEY);
  }

  function logout() {
    setSession(null);
  }

  const value = useMemo(
    () => ({
      authenticated: Boolean(session?.token),
      token: session?.token || null,
      user: session?.user || null,
      setSession,
      logout
    }),
    [session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}