import type { SqliteDb } from "../db/connection";
import { getMeta, setMeta } from "../db/repo/meta";

export type SummaryLanguage = "tr" | "source";

/** Varsayılan Türkçe: İngilizce kaynaklar da Türkçe özetlenir. */
export function getSummaryLanguage(db: SqliteDb): SummaryLanguage {
  return getMeta(db, "summary_language") === "source" ? "source" : "tr";
}

export function setSummaryLanguage(db: SqliteDb, language: SummaryLanguage): void {
  setMeta(db, "summary_language", language);
}
