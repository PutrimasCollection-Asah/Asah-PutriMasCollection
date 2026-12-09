import { BadRequest, Conflict } from "../../shared/errors/error.ts";
import {
    type AuthDeps,
    createSession,
    normalizeEmail,
    toPublicUser,
} from "../auth_sessions/service.ts";

export interface SignUpInput {
    name: string;
    email: string;
    password: string;
}

/**
 * Buat akun baru lalu langsung masuk (tanpa verifikasi email).
 * Peran selalu `pelanggan`; akun admin dibuat manual di database.
 */
export async function signUp(deps: AuthDeps, input: SignUpInput) {
    const name = input.name.trim();
    if (name.length < 2) throw new BadRequest("Nama minimal 2 karakter.");

    const email = normalizeEmail(input.email);
    // Cek lebih dulu agar tidak menghabiskan CPU untuk hash kalau email sudah ada.
    if (await deps.repo.findUserByEmail(email)) throw new Conflict("Email sudah terdaftar.");

    const passwordHash = await deps.password.hash(input.password);
    const user = await deps.repo.insertUser({ name, email, passwordHash });
    // `null` berarti ada pendaftaran lain dengan email yang sama yang menyelesaikan lebih dulu.
    if (!user) throw new Conflict("Email sudah terdaftar.");

    const session = await createSession(deps, user.id);
    return { user: toPublicUser(user), ...session };
}
