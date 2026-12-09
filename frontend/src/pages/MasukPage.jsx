import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AuthShell, Field, buttonClass, inputClass } from "@/components/site/AuthShell";
import { Seo } from "@/components/site/Seo";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

/** Masuk dengan email dan kata sandi: `POST /login`. Backend mengirim cookie sesi. */
export default function MasukPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Kembali ke halaman asal (mis. /admin) setelah masuk. Hanya path di situs ini.
  const next = params.get("next");
  const tujuan = next && /^\/(?!\/)[\w\-/]*$/.test(next) ? next : "/";
  const { refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [pesan, setPesan] = useState("");
  const [mengirim, setMengirim] = useState(false);

  async function masuk(e) {
    e.preventDefault();
    setMengirim(true);
    setPesan("");
    try {
      await api("/login", {
        method: "POST",
        json: { email: email.trim(), password: sandi },
      });
      await refresh();
      navigate(tujuan);
    } catch (err) {
      setPesan(errorMessage(err, "Email atau kata sandi salah."));
    } finally {
      setMengirim(false);
    }
  }

  return (
    <>
      <Seo title="Masuk — Tenun PutriMas" description="Masuk ke akun Tenun PutriMas." noindex />
      <AuthShell
        eyebrow="Akun Pelanggan"
        title="Masuk"
        description="Masuk dengan email dan kata sandi akunmu."
        footer={
          <>
            Belum punya akun?{" "}
            <Link to="/daftar" className="font-semibold text-primary hover:underline">
              Daftar
            </Link>
          </>
        }
      >
        <form className="space-y-4" onSubmit={masuk}>
          <Field label="Email">
            <input
              type="email"
              name="email"
              autoComplete="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Kata sandi">
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              className={inputClass}
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
              required
            />
          </Field>
          {pesan && (
            <p role="alert" className="text-sm text-destructive">
              {pesan}
            </p>
          )}
          <button type="submit" className={buttonClass} disabled={mengirim}>
            {mengirim ? "Memeriksa…" : "Masuk"}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
