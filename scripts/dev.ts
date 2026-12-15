// Start api, worker, and web together in local development.
// Usage: npm run dev (forwards SIGINT/SIGTERM to all three process trees).
import { spawn, type ChildProcess } from "node:child_process";

interface ServiceSpec {
  name: string;
  script: string;
  color: string;
}

const SERVICES: readonly ServiceSpec[] = [
  { name: "api", script: "dev:api", color: "\x1b[36m" },
  { name: "worker", script: "dev:worker", color: "\x1b[33m" },
  { name: "web", script: "dev:web", color: "\x1b[32m" },
];

const RESET = "\x1b[0m";
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const useColor = Boolean(process.stdout.isTTY);

function prefixStream(stream: NodeJS.ReadableStream | null, target: NodeJS.WriteStream, tag: string) {
  if (!stream) return;
  let rest = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk: string) => {
    const lines = (rest + chunk).split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) target.write(`${tag} ${line}\n`);
  });
  stream.on("end", () => {
    if (rest) target.write(`${tag} ${rest}\n`);
  });
}

const children = new Map<string, ChildProcess>();
let shuttingDown = false;
let exitCode = 0;

function stopAll(signal: NodeJS.Signals = "SIGTERM") {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children.values()) {
    if (!child.pid || child.killed) continue;
    try {
      if (process.platform !== "win32") process.kill(-child.pid, signal);
      else child.kill(signal);
    } catch {
      // Child already exited.
    }
  }
  const timer = setTimeout(() => {
    for (const child of children.values()) {
      if (!child.pid) continue;
      try {
        if (process.platform !== "win32") process.kill(-child.pid, "SIGKILL");
        else child.kill("SIGKILL");
      } catch {
        // Ignore already dead children.
      }
    }
    process.exit(exitCode || 1);
  }, 5000);
  timer.unref();
}

for (const svc of SERVICES) {
  const tag = useColor ? `${svc.color}[${svc.name}]${RESET}` : `[${svc.name}]`;
  const child = spawn(npmCmd, ["run", svc.script], {
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
    env: process.env,
  });
  children.set(svc.name, child);
  prefixStream(child.stdout, process.stdout, tag);
  prefixStream(child.stderr, process.stderr, tag);

  child.on("exit", (code, sig) => {
    children.delete(svc.name);
    if (!shuttingDown) {
      const reason = sig ? `signal ${sig}` : `code ${code ?? 0}`;
      process.stderr.write(`${tag} exited unexpectedly (${reason}); stopping remaining services...\n`);
      exitCode = code ?? 1;
      stopAll("SIGTERM");
    }
    if (children.size === 0) process.exit(exitCode);
  });
}

process.on("SIGINT", () => stopAll("SIGINT"));
process.on("SIGTERM", () => stopAll("SIGTERM"));
