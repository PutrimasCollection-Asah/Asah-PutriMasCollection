import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AuthShell, Field, buttonClass, inputClass } from "@/components/site/AuthShell";
import { Seo } from "@/components/site/Seo";
import { ApiError, api, errorMessage } from "@/lib/api";

/**
 * TODO: backend belum punya endpoint masuk (modules/auth_sessions masih kosong).
 * Samakan path dan nama field body di bawah dengan route yang nanti dibuat di sana.
 */
const LOGIN_PATH = "/login";

export default function MasukPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [pesan, setPesan] = useState("");
  const [mengirim, setMengirim] = useState(false);

  async function masuk(e) {
    e.preventDefault();
    setMengirim(true);
    setPesan("");
    try {
      await api(LOGIN_PATH, {
        method: "POST",
        json: { email: email.trim(), password: sandi },
      });
      navigate("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setPesan("Fitur masuk belum tersedia di server.");
      } else {
        setPesan(errorMessage(err, "Email atau kata sandi salah."));
      }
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
