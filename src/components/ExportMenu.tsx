"use client";

import { useT } from "@/lib/i18n/client";

import { useState } from "react";
import { buildMarkdown, buildTxt, slugify } from "@/lib/export/format";
import { ChevronDownIcon } from "@/components/Icons";
import type { DocumentRow } from "@/lib/db/repo/documents";
import type { OutputRow } from "@/lib/db/repo/outputs";

function downloadFile(filename: string, content: string | Blob, mime: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Varyant-etiketli dışa aktarma menüsü. Pano/TXT/Markdown/PDF tarayıcıda;
 * DOCX ve uzak hedefler sunucudan (revizyon/Varyant bilgisiyle).
 */
export function ExportMenu({
  document: doc,
  output,
  editedContent,
  variantLabel,
  revisionId,
  onMessage,
}: {
  document: DocumentRow;
  output: OutputRow | null;
  editedContent?: string;
  variantLabel: string;
  revisionId?: number;
  onMessage: (message: string) => void;
}) {
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);

  const payload = output
    ? { document: doc, output, revisionId }
    : { document: doc, output: null, editedContent };
  const content = output ? output.content : (editedContent ?? doc.original_text);
  const base = `${slugify(doc.title)}-${slugify(variantLabel)}`;

  async function postTarget(target: "pdf" | "docx" | "notion" | "telegram"): Promise<void> {
    setBusy(target);
    try {
      const response = await fetch(`/api/export/${target}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          outputId: output?.id,
          documentId: output ? undefined : doc.id,
          revisionId: revisionId ?? null,
          variantLabel,
        }),
      });
      if (target === "pdf" || target === "docx") {
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
          onMessage(body?.error ?? body?.message ?? (target === "pdf" ? t("PDF oluşturulamadı") : t("DOCX üretilemedi")));
          return;
        }
        const blob = await response.blob();
        downloadFile(`${base}.${target}`, blob, "application/octet-stream");
        onMessage(t("{0} {1} indirildi.", variantLabel, target.toUpperCase()));
        return;
      }
      const body = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      onMessage(body?.message ?? t("İşlem tamamlanamadı"));
    } catch {
      onMessage(t("Sunucuya ulaşılamadı"));
    } finally {
      setBusy(null);
    }
  }

  const itemClass =
    "block min-h-[36px] w-full rounded-lg px-3 text-left text-sm text-stone-700 hover:bg-stone-100 dark:text-stone-300 disabled:opacity-40 dark:hover:bg-stone-800";

  return (
    <details className="group/export no-print">
      <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between rounded-lg px-3 text-sm marker:hidden hover:bg-stone-100 dark:hover:bg-stone-800">
        <span>{t("Dışa Aktar ·")}{" "}{variantLabel}</span>
        <ChevronDownIcon size={16} className="text-stone-500 transition-transform group-open/export:rotate-180" />
      </summary>
      <div className="pb-1 pl-3">
        <button
          type="button"
          className={itemClass}
          onClick={() => {
            void navigator.clipboard
              .writeText(content)
              .then(() => onMessage(t("Panoya kopyalandı.")))
              .catch(() => onMessage(t("Kopyalanamadı")));
          }}
        >
          {t("Panoya Kopyala")}
        </button>
        <button
          type="button"
          className={itemClass}
          onClick={() => downloadFile(`${base}.txt`, buildTxt(payload, variantLabel), "text/plain")}
        >
          {t("TXT indir")}</button>
        <button
          type="button"
          className={itemClass}
          onClick={() => downloadFile(`${base}.md`, buildMarkdown(payload, variantLabel), "text/markdown")}
        >
          {t("Markdown indir")}</button>
        <button type="button" className={itemClass} onClick={() => window.print()}>
          {t("Yazdır…")}</button>
        <button type="button" className={itemClass} disabled={busy !== null} onClick={() => void postTarget("pdf")}>
          {busy === "pdf" ? t("PDF hazırlanıyor…") : t("PDF indir")}
        </button>
        <button type="button" className={itemClass} disabled={busy !== null} onClick={() => void postTarget("docx")}>
          {busy === "docx" ? t("DOCX üretiliyor…") : t("DOCX indir")}
        </button>
        <div className="my-1 border-t border-stone-200 dark:border-stone-700" />
        <button type="button" className={itemClass} disabled={busy !== null} onClick={() => void postTarget("notion")}>
          {busy === "notion" ? t("Gönderiliyor…") : t("Notion'a gönder")}
        </button>
        <button type="button" className={itemClass} disabled={busy !== null} onClick={() => void postTarget("telegram")}>
          {busy === "telegram" ? t("Gönderiliyor…") : t("Telegram'a gönder")}
        </button>
      </div>
    </details>
  );
}
