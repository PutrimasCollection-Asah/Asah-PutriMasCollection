import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import {
  AuthShell,
  PasswordField,
  Field,
  buttonClass,
  inputClass,
} from "@/components/site/AuthShell";
import { Seo } from "@/components/site/Seo";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Batas yang sama dengan validasi di backend (modules/signup_sessions/schema.ts). */
const NAME_MIN = 2;
const NAME_MAX = 60;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

/**
 * Daftar dengan nama, email, dan kata sandi: `POST /sign-up`.
 * Backend langsung membuat sesi (cookie), jadi pengguna otomatis masuk.
 */
export default function DaftarPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [pesan, setPesan] = useState("");
  const [mengirim, setMengirim] = useState(false);

  function periksa() {
    const namaBersih = nama.trim();
    if (namaBersih.length < NAME_MIN || namaBersih.length > NAME_MAX) {
      return `Nama harus ${NAME_MIN}–${NAME_MAX} karakter.`;
    }
    if (!EMAIL_RE.test(email.trim())) return "Masukkan alamat email yang valid.";
    if (sandi.length < PASSWORD_MIN) return `Kata sandi minimal ${PASSWORD_MIN} karakter.`;
    if (sandi.length > PASSWORD_MAX) return `Kata sandi maksimal ${PASSWORD_MAX} karakter.`;
    return "";
  }

  async function daftar(e) {
    e.preventDefault();
    const masalah = periksa();
    if (masalah) {
      setPesan(masalah);
      return;
    }
    setMengirim(true);
    setPesan("");
    try {
      await api("/sign-up", {
        method: "POST",
        json: { name: nama.trim(), email: email.trim(), password: sandi },
      });
      await refresh();
      toast.success("Akun Anda sudah jadi. Silakan lihat-lihat koleksinya.");
      navigate("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setPesan("Email ini sudah terdaftar. Silakan masuk.");
      } else {
        setPesan(
          errorMessage(err, "Pendaftaran gagal. Periksa kembali nama, email, dan kata sandi Anda."),
        );
      }
    } finally {
      setMengirim(false);
    }
  }

  return (
    <>
      <Seo title="Daftar — Tenun PutriMas" description="Buat akun Tenun PutriMas." noindex />
      <AuthShell
        eyebrow="Akun PutriMas"
        title="Daftar"
        description="Cukup nama, email, dan kata sandi. Setelah itu kain favorit dan keranjang Anda tersimpan di akun ini."
        footer={
          <>
            Sudah punya akun?{" "}
            <Link to="/masuk" className="link-underline font-semibold text-primary">
              Masuk
            </Link>
          </>
        }
      >
        <form className="space-y-4" onSubmit={daftar} noValidate>
          <Field label="Nama">
            <input
              type="text"
              name="name"
              autoComplete="name"
              maxLength={NAME_MAX}
              className={inputClass}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
            />
          </Field>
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
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            hint={`Minimal ${PASSWORD_MIN} karakter.`}
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
          />
          {pesan && (
            <p role="alert" className="text-sm text-destructive">
              {pesan}
            </p>
          )}
          <button type="submit" className={buttonClass} disabled={mengirim}>
            {mengirim ? "Membuat akun…" : "Daftar"}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
