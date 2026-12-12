"use client";

import { useT } from "@/lib/i18n/client";
import Link from "next/link";
import type { DocumentListItem } from "@/lib/db/repo/documents";
import { isSummaryLevel, operationLabel } from "@/lib/types";
import { StarIcon } from "@/components/Icons";
import { summaryPreview } from "@/lib/text/summaryPreview";

export type OutputBadge = { operation: "readability" | "summary"; summary_level: string };

function dateOf(iso: string): string {
  return iso.slice(0, 10);
}

export function DocumentList({
  docs,
  outputsByDoc,
  emptyMessage,
}: {
  docs: DocumentListItem[];
  outputsByDoc: Map<number, OutputBadge[]>;
  emptyMessage?: string;
}) {
  const t = useT();
  if (docs.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 px-6 py-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
        {emptyMessage ?? t("Burada henüz bir şey yok. Ana sayfadan bir bağlantı veya metin ekleyerek başla.")}
      </div>
    );
  }
  return (
    <ul className="divide-y divide-stone-200 border-y border-stone-200 dark:divide-stone-800 dark:border-stone-800">
      {docs.map((doc) => {
        const badges = outputsByDoc.get(doc.id) ?? [];
        return (
          <li key={doc.id}>
            <Link
              href={`/doc/${doc.id}`}
              className="group block rounded-sm px-1 py-3 transition-colors hover:bg-stone-100 dark:hover:bg-stone-900/55 sm:px-3 sm:py-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 break-words font-medium leading-snug text-stone-900 group-hover:underline dark:text-stone-100">
                  {doc.title || t("Adsız")}
                </h3>
                {doc.favorite ? (
                  <span className="shrink-0 text-amber-500" title={t("Favori")}>
                    <StarIcon size={16} filled />
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
                <span>{doc.source_domain ?? t("metin")}</span>
                <span aria-hidden>·</span>
                <span>{dateOf(doc.created_at)}</span>
                {doc.read_state === "reading" ? (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                    {t("Okuyorum")}</span>
                ) : null}
                {doc.read_state === "done" ? (
                  <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-stone-700/70 dark:text-stone-400">
                    {t("Bitti")}</span>
                ) : null}
                {doc.has_edit ? (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-800 dark:bg-sky-900/50 dark:text-sky-300">
                    {t("Düzenlenmiş")}</span>
                ) : null}
                {doc.has_note ? (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                    {t("Notlu")}</span>
                ) : null}
                {badges.map((badge, index) => (
                  <span
                    key={index}
                    className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-700 dark:bg-stone-700/70 dark:text-stone-300"
                  >
                    {badge.operation === "summary" && isSummaryLevel(badge.summary_level)
                      ? t("Özet · {0}", badge.summary_level === "short" ? t("Kısa") : badge.summary_level === "normal" ? t("Normal") : t("Detaylı"))
                      : t(operationLabel[badge.operation])}
                  </span>
                ))}
              </div>
              <p className="mt-1 line-clamp-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400 sm:line-clamp-2">
                {summaryPreview(doc.summary_head) ?? doc.preview}
              </p>
              {doc.matched && doc.matched.length > 0 ? (
                <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                  {t("Eşleşme:")}{" "}{doc.matched.join(", ")}
                </p>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
