import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  AuthShell,
  PasswordField,
  Field,
  buttonClass,
  inputClass,
} from "@/components/site/AuthShell";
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
        eyebrow="Akun PutriMas"
        title="Masuk"
        description="Masuk untuk membuka kain yang sudah Anda simpan dan melanjutkan isi keranjang konsultasi."
        footer={
          <>
            Baru pertama kali di sini?{" "}
            <Link to="/daftar" className="link-underline font-semibold text-primary">
              Buat akun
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
              placeholder="nama@contoh.com"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <PasswordField
            autoComplete="current-password"
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
          />
          {pesan && (
            <p role="alert" className="text-sm text-destructive">
              {pesan}
            </p>
          )}
          <button type="submit" className={buttonClass} disabled={mengirim}>
            {mengirim ? "Sebentar…" : "Masuk"}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
