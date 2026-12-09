import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

/** Status masuk saat ini: `{ user, loading, refresh, logout }`. Harus di dalam `<AuthProvider>`. */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>.");
  return ctx;
}
