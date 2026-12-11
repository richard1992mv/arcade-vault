"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "av_user";

export type StoredUser = { name: string } | null;

interface UserContextValue {
  user: StoredUser;
  login: (name: string) => void;
  logout: () => void;
}

const UserContext = createContext<UserContextValue | null>(null);

function readStoredUser(): StoredUser {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof (parsed as { name?: unknown }).name === "string") {
      return { name: (parsed as { name: string }).name };
    }
  } catch {
    // localStorage no disponible o JSON corrupto: se sigue sin usuario.
  }
  return null;
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  // El primer render (servidor y cliente) siempre es "sin usuario" para evitar
  // desajustes de hidratación. av_user se lee tras montar.
  const [user, setUser] = useState<StoredUser>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con localStorage tras hidratar
    setUser(readStoredUser());
  }, []);

  const login = useCallback((name: string) => {
    const next = { name };
    setUser(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Sin persistencia: la sesión vive solo en memoria.
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nada que borrar si localStorage no está disponible.
    }
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser debe usarse dentro de <UserProvider>");
  return ctx;
}
