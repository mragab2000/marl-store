import { spawn } from "node:child_process";
import { env, resetDatabase, STAND_IN } from "../test-env";

export default async function setup() {
  await resetDatabase();
  const child = spawn("npx", ["tsx", "tests/stripe-stand-in.ts"], { env: { ...process.env, ...env }, stdio: "inherit", detached: true });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://localhost:${STAND_IN}/_test/state`); break; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  await fetch(`http://localhost:${STAND_IN}/_test/mute`, { method: "POST", body: "1" }); // No web server here to receive webhooks.
  return () => { if (child.pid) process.kill(-child.pid); };
}
