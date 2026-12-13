import { closeDb } from "@aihot/backend/db";
import { syncAllProducts } from "../backend/sync.ts";

try {
  const results = await syncAllProducts();
  for (const r of results) {
    console.log(`[reset-monitor] ${r.productKey}: ${r.status}${r.httpStatus ? ` (${r.httpStatus})` : ""}${r.error ? ` - ${r.error}` : ""}`);
  }
  if (results.some((r) => r.status === "error")) {
    process.exitCode = 1;
  }
} finally {
  await closeDb();
}
