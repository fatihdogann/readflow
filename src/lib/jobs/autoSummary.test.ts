import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../db/testDb";
import { listJobsByDocument } from "../db/repo/jobs";
import { createDocumentFromInput } from "../documents/service";
import { queueAutoSummary, setAutoSummaryEnabled } from "./autoSummary";

const LONG = "Okumaya değer bir paragraf. ".repeat(80);

describe("queueAutoSummary", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uzun metne kısa özet işi açar; kısa metinde ve kapalıyken açmaz", async () => {
    vi.stubEnv("READFLOW_AGENT_MODE", "mock");
    const handle = createTestDb();
    const add = async (text: string) => {
      const doc = await createDocumentFromInput(handle.db, { text });
      queueAutoSummary(handle.db, doc);
      return listJobsByDocument(handle.db, doc.id, 5);
    };
    try {
      expect(await add(LONG)).toMatchObject([{ operation: "summary", summary_level: "short", status: "pending" }]);
      expect(await add("Kısa not")).toEqual([]);
      setAutoSummaryEnabled(handle.db, false);
      expect(await add(LONG)).toEqual([]);
    } finally {
      handle.cleanup();
    }
  });
});
