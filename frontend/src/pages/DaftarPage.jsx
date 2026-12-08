import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import {
  AuthShell,
  Field,
  buttonClass,
  inputClass,
  linkButtonClass,
} from "@/components/site/AuthShell";
import { Seo } from "@/components/site/Seo";
import { api, errorMessage } from "@/lib/api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^\d{8}$/;

/**
 * Pendaftaran dua langkah, sesuai backend:
 *   1. POST /sign-up         { email }  -> backend mengirim kode ke email
 *   2. POST /sign-up/verify  { code }   -> kode 8 digit
 * Kirim ulang kode: POST /sign-up/resend.
 */
export default function DaftarPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [kode, setKode] = useState("");
  const [pesan, setPesan] = useState("");
  const [mengirim, setMengirim] = useState(false);

  async function kirimEmail(e) {
    e.preventDefault();
    const alamat = email.trim();
    if (!EMAIL_RE.test(alamat)) {
      setPesan("Masukkan alamat email yang valid.");
      return;
    }
    setMengirim(true);
    setPesan("");
    try {
      await api("/sign-up", { method: "POST", json: { email: alamat } });
      setEmail(alamat);
      setStep("kode");
    } catch (err) {
      setPesan(errorMessage(err, "Pendaftaran gagal. Periksa emailmu lalu coba lagi."));
    } finally {
      setMengirim(false);
    }
  }

  async function verifikasi(e) {
    e.preventDefault();
    if (!CODE_RE.test(kode)) {
      setPesan("Kode verifikasi terdiri dari 8 digit angka.");
      return;
    }
    setMengirim(true);
    setPesan("");
    try {
      await api("/sign-up/verify", { method: "POST", json: { code: kode } });
      toast.success("Email terverifikasi. Silakan masuk.");
      navigate("/masuk");
    } catch (err) {
      setPesan(errorMessage(err, "Kode salah atau sudah kedaluwarsa."));
    } finally {
      setMengirim(false);
    }
  }

  async function kirimUlang() {
    setMengirim(true);
    setPesan("");
    try {
      await api("/sign-up/resend", { method: "POST" });
      toast.success("Kode baru sudah dikirim ke emailmu.");
    } catch (err) {
      setPesan(errorMessage(err, "Kode belum bisa dikirim ulang. Coba lagi nanti."));
    } finally {
      setMengirim(false);
    }
  }

  function gantiEmail() {
    setStep("email");
    setKode("");
    setPesan("");
  }

  return (
    <>
      <Seo
        title="Daftar — Tenun PutriMas"
        description="Buat akun Tenun PutriMas dengan verifikasi email."
        noindex
      />
      <AuthShell
        eyebrow="Akun Pelanggan"
        title="Daftar"
        description={
          step === "email"
            ? "Masukkan emailmu, kami kirimkan kode verifikasi."
            : `Kami mengirim kode 8 digit ke ${email}.`
        }
        footer={
          <>
            Sudah punya akun?{" "}
            <Link to="/masuk" className="font-semibold text-primary hover:underline">
              Masuk
            </Link>
          </>
        }
      >
        {step === "email" ? (
          <form className="space-y-4" onSubmit={kirimEmail} noValidate>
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
            {pesan && (
              <p role="alert" className="text-sm text-destructive">
                {pesan}
              </p>
            )}
            <button type="submit" className={buttonClass} disabled={mengirim}>
              {mengirim ? "Mengirim…" : "Kirim kode"}
            </button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={verifikasi} noValidate>
            <Field label="Kode verifikasi">
              <input
                type="text"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                placeholder="12345678"
                className={`${inputClass} tracking-[0.3em]`}
                value={kode}
                onChange={(e) => setKode(e.target.value.replace(/\D/g, ""))}
                required
              />
            </Field>
            {pesan && (
              <p role="alert" className="text-sm text-destructive">
                {pesan}
              </p>
            )}
            <button type="submit" className={buttonClass} disabled={mengirim}>
              {mengirim ? "Memeriksa…" : "Verifikasi"}
            </button>
            <div className="flex items-center justify-between">
              <button
                type="button"
                className={linkButtonClass}
                onClick={kirimUlang}
                disabled={mengirim}
              >
                Kirim ulang kode
              </button>
              <button
                type="button"
                className={linkButtonClass}
                onClick={gantiEmail}
                disabled={mengirim}
              >
                Ganti email
              </button>
            </div>
          </form>
        )}
      </AuthShell>
    </>
  );
}
