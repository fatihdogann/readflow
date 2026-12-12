import { getEnvironmentLock } from "../agent/profiles";
import type { SqliteDb } from "../db/connection";
import type { DocumentRow } from "../db/repo/documents";
import { getMeta, setMeta } from "../db/repo/meta";
import { createJobWithSnapshot } from "./create";

const KEY = "auto_summary";
/** Bundan kısa metnin özeti kendisinden kısa olmaz. */
const MIN_CHARS = 1500;

export function isAutoSummaryEnabled(db: SqliteDb): boolean {
  return getMeta(db, KEY) !== "0";
}

export function setAutoSummaryEnabled(db: SqliteDb, enabled: boolean): void {
  setMeta(db, KEY, enabled ? "1" : "0");
}

/** Yeni belge için kısa özet işi açar. Özet açılamazsa belge yine de eklenmiş sayılır. */
export function queueAutoSummary(db: SqliteDb, document: DocumentRow): void {
  if (!isAutoSummaryEnabled(db) || document.original_text.length < MIN_CHARS) return;
  if (getEnvironmentLock().reason === "mode" && process.env.READFLOW_AGENT_MODE?.trim().toLowerCase() === "none") return;
  try {
    createJobWithSnapshot(db, { documentId: document.id, operation: "summary", summaryLevel: "short" });
  } catch (error) {
    console.error("[auto-summary] iş açılamadı:", error instanceof Error ? error.message : error);
  }
}
