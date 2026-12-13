import { closeDb } from "@aihot/backend/db";
import { syncAllBoards } from "../backend/sync.ts";

try {
  const results = await syncAllBoards();
  for (const r of results) {
    console.log(`[leaderboard] ${r.boardKey}: ${r.status}${r.httpStatus ? ` (${r.httpStatus})` : ""}${r.count !== undefined ? ` rows=${r.count}` : ""}${r.error ? ` - ${r.error}` : ""}`);
  }
  if (results.some((r) => r.status === "error")) {
    process.exitCode = 1;
  }
} finally {
  await closeDb();
}
