import { useCallback, useEffect, useMemo, useState } from "react";

import { api } from "@/lib/api";
import { AuthContext } from "@/lib/auth-context";

/**
 * Route sesi di backend (backend/src/modules/auth_sessions):
 *   GET  /me      -> data pengguna yang sedang masuk (401 jika belum masuk)
 *   POST /logout  -> mengakhiri sesi (cookie dihapus)
 */
const ME_PATH = "/me";
const LOGOUT_PATH = "/logout";

/**
 * Menormalkan respons `/me` menjadi `{ id, name, role, photo }`.
 * Mengembalikan `null` jika responsnya tidak memuat identitas pengguna.
 */
function toUser(data) {
  const raw = data?.user ?? data;
  if (!raw || typeof raw !== "object") return null;
  const name = raw.name ?? raw.username ?? raw.email;
  if (!name) return null;
  return {
    id: raw.id,
    name: String(name),
    role: raw.role,
    photo: raw.avatarUrl ?? raw.photo ?? null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  /** Muat ulang pengguna dari server; gagal apa pun dianggap belum masuk. */
  const refresh = useCallback(async () => {
    try {
      setUser(toUser(await api(ME_PATH)));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Keluar. Melempar error jika server menolak, sehingga status masuk tidak berubah palsu. */
  const logout = useCallback(async () => {
    await api(LOGOUT_PATH, { method: "POST" });
    setUser(null);
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("putrimas-session");
      channel.postMessage("logout");
      channel.close();
    }
  }, []);

  useEffect(() => {
    refresh();
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("putrimas-session");
    channel.onmessage = () => setUser(null);
    return () => channel.close();
  }, [refresh]);

  const value = useMemo(
    () => ({ user, loading, refresh, logout }),
    [user, loading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
