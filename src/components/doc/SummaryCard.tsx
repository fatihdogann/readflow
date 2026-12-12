"use client";

import { useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { DocumentDetail } from "@/lib/documents/service";
import { useT } from "@/lib/i18n/client";

/** Uzun özet makaleyi ekranın altına itmesin: bundan uzunsa kapalı başlar. */
const COLLAPSE_CHARS = 240;

/** Kısa özet makalenin üstünde durur; hazır değilse durumunu söyler. Hiç istenmediyse görünmez. */
export function SummaryCard({ detail, onRetry }: { detail: DocumentDetail; onRetry: (jobId: number) => void }) {
  const t = useT();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const output = detail.outputs.find((item) => item.operation === "summary" && item.summary_level === "short");
  const job = detail.jobs.find((item) => item.operation === "summary" && item.summary_level === "short");
  const working = job?.status === "pending" || job?.status === "processing";
  const failed = job?.status === "failed" && job.cancelled !== 1;
  if (!output && !working && !failed) return null;

  const long = (output?.content.length ?? 0) > COLLAPSE_CHARS;
  return (
    <section aria-label={t("Kısa özet")} className="no-print rounded-xl bg-stone-100 px-4 py-3 dark:bg-stone-900/60">
      <h2 className="text-sm font-semibold">{t("Kısa özet")}</h2>
      {output ? (
        <>
          <div
            id={bodyId}
            className={`summary-body mt-1.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300 ${
              long && !open ? "summary-body-clamped" : ""
            }`}
          >
            <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>{output.content}</ReactMarkdown>
          </div>
          {long ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => setOpen((value) => !value)}
              className="mt-1 min-h-[40px] text-sm font-medium underline underline-offset-4"
            >
              {open ? t("Daralt") : t("Özetin tamamını göster")}
            </button>
          ) : null}
        </>
      ) : (
        <p role="status" className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          {working ? t("Hazırlanıyor. Bu sırada okumaya başlayabilirsin.") : t("Özet hazırlanamadı.")}
          {failed && job ? (
            <button
              type="button"
              onClick={() => onRetry(job.id)}
              className="ml-2 min-h-[40px] font-medium text-stone-900 underline underline-offset-4 dark:text-stone-100"
            >
              {t("Yeniden dene")}
            </button>
          ) : null}
        </p>
      )}
    </section>
  );
}
