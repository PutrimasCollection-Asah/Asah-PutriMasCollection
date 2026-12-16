// Build untuk Vercel memakai Build Output API v3 (https://vercel.com/docs/build-output-api/v3).
// Hasilnya .vercel/output berisi satu function Node yang membungkus dist/vercel.js, sehingga
// builder TypeScript milik Vercel tidak dipakai. Dijalankan: `node scripts/vercel-build.mjs`.
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";

const run = (cmd, cwd) => execSync(cmd, { stdio: "inherit", cwd });

run("npx prisma generate");
run("npx tsc -p tsconfig.build.json");

const out = ".vercel/output";
const fn = `${out}/functions/api.func`;
rmSync(out, { recursive: true, force: true });
mkdirSync(fn, { recursive: true });

cpSync("dist", `${fn}/dist`, { recursive: true });
cpSync("package.json", `${fn}/package.json`);
cpSync("package-lock.json", `${fn}/package-lock.json`);
run("npm ci --omit=dev --ignore-scripts", fn);

writeFileSync(`${fn}/index.js`, 'export { default } from "./dist/vercel.js";\n');
writeFileSync(
    `${fn}/.vc-config.json`,
    JSON.stringify({ runtime: "nodejs24.x", handler: "index.js", launcherType: "Nodejs" }, null, 2),
);
writeFileSync(
    `${out}/config.json`,
    JSON.stringify({ version: 3, routes: [{ src: "/(.*)", dest: "/api" }] }, null, 2),
);
console.log("Vercel output siap di", out);
