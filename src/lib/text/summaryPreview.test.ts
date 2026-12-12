import { describe, expect, it } from "vitest";
import { summaryPreview } from "./summaryPreview";

describe("summaryPreview", () => {
  it("başlık, künye ve Markdown işaretlerini atar", () => {
    const md = "## Özet: Faiz\n\n**Yazar:** A. B.\n\n![g](https://x/y.png)\n- **Fed** faizi [sabit](https://x) tuttu.\n- Enflasyon `%3`.";
    expect(summaryPreview(md)).toBe("Fed faizi sabit tuttu. Enflasyon %3.");
  });
  it("boşsa null, uzunsa kısaltır", () => {
    expect(summaryPreview("## Yalnız başlık")).toBeNull();
    expect(summaryPreview(null)).toBeNull();
    expect(summaryPreview("a ".repeat(300), 20)).toHaveLength(20);
  });
});
