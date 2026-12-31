// One command to try WedRobe on your own computer, with a built-in database (no setup):
//   npm run local     → http://localhost:3000
// Data is kept in the .pglite folder. Delete that folder to start fresh.
import { spawn } from "node:child_process";

const env = { ...process.env, DATABASE_URL: process.env.DATABASE_URL || "pglite:.pglite" };
const isWin = process.platform === "win32";
const run = (cmd, args) =>
  new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: "inherit", env, shell: isWin });
    p.on("exit", (code) => (code === 0 ? res() : rej(new Error(`${cmd} ${args.join(" ")} exited with ${code}`))));
  });

console.log("\n  WedRobe · local mode (built-in database in ./.pglite)\n");
await run("npx", ["tsx", "scripts/migrate.ts", ...process.argv.slice(2)]);
console.log("\n  Open http://localhost:3000");
console.log("  Stylist: charan@wedrobe.demo · Client: amrut@wedrobe.demo · Password: " + (process.env.DEMO_PASSWORD || "WedRobe@2026") + "\n");
await run("npx", ["next", "dev", "--port", "3000"]);
