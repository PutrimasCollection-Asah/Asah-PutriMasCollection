// Berkas masuk untuk deteksi Express otomatis di Vercel (mencari app/index/server, `index` lebih dulu
// daripada `server`). Logikanya ada di vercel.ts. Docker/VPS tetap memakai src/main.ts.
export { default } from "./vercel.ts";
