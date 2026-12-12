"use client";

import { useT } from "@/lib/i18n/client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FolderRow } from "@/lib/db/repo/folders";
import type { JobRow } from "@/lib/db/repo/jobs";
import type { DocumentDetail } from "@/lib/documents/service";
import type { SummaryLevel } from "@/lib/types";
import { useDocDetail } from "./doc/useDocDetail";
import { DocHeader } from "./doc/DocHeader";
import { AiActions, type AiSelection } from "./doc/AiActions";
import { ContentTabs } from "./doc/ContentTabs";
import { SummaryCard } from "./doc/SummaryCard";
import { NotesPanel } from "./doc/NotesPanel";
import { ChatPanel } from "./doc/ChatPanel";
import { RightRail, type RailTab } from "./doc/RightRail";
import { AnnotationList, useAnnotations } from "./doc/Highlights";
import { ReadingProgress } from "./doc/ReadingProgress";
import { Toast } from "./doc/Toast";
import { mutateJson } from "@/lib/client/api";
import { notifyFoldersChanged } from "@/lib/client/events";

/** Silme sonrası "Geri al" penceresi; dolunca arşive yönlendirilir. */
const UNDO_WINDOW_MS = 12_000;

export function DocWorkspace({
  initial,
  folders,
  alreadyArchived = false,
}: {
  initial: DocumentDetail;
  folders: FolderRow[];
  /** Eklenmek istenen bağlantı arşivde zaten vardı. */
  alreadyArchived?: boolean;
}) {
  const t = useT();
  const { detail, setDetail, refresh, statusError } = useDocDetail(initial);
  const [tab, setTab] = useState<"original" | "edited" | "ai-edit" | "summary">("original");
  const [selection, setSelection] = useState<AiSelection>({
    aiProfileId: null,
    sourceKind: "auto",
    includeNotes: false,
    summaryLevel: "normal",
  });
  const [notice, setNotice] = useState<string | null>(
    alreadyArchived ? t("Bu bağlantı zaten arşivindeydi, kayıtlı belgeyi açtım.") : null,
  );
  // Dışa aktarma menüsü etkin sekmeyi bilir ama başlıktaki "Diğer" içinde durur.
  const [exportSlot, setExportSlot] = useState<HTMLElement | null>(null);
  // Tek yardımcı sütun: Not / Vurgular / AI'a sor aynı rafta sekme.
  const [rail, setRail] = useState<RailTab | null>(null);
  const [pendingQuote, setPendingQuote] = useState<string | null>(null);
  const [focusNoteId, setFocusNoteId] = useState<number | null>(null);
  const [linkedIds, setLinkedIds] = useState<number[]>([]);
  const [deleted, setDeleted] = useState(false);
  const [undoError, setUndoError] = useState<string | null>(null);
  const router = useRouter();

  const annotationStore = useAnnotations(detail.document.id);
  const { annotations, update: updateAnnotation, remove: removeAnnotation } = annotationStore;

  // Silindikten sonra geri alma penceresi: süre dolunca arşive dön.
  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => router.push("/history"), UNDO_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [deleted, router]);

  // Sayfa yenilenince "zaten arşivindeydi" bildirimi tekrarlanmasın.
  useEffect(() => {
    if (alreadyArchived) window.history.replaceState(null, "", window.location.pathname);
  }, [alreadyArchived]);

  async function retrySummary(jobId: number): Promise<void> {
    try {
      await mutateJson(`/api/jobs/${jobId}/retry`, "POST");
      await refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("Yeniden deneme başarısız"));
    }
  }

  const toggleRail = (next: RailTab): void => setRail((current) => (current === next ? null : next));

  /** Vurgu notunu düzenlemek için rafı Vurgular sekmesinde açar. */
  const focusNote = useCallback((annotationId: number): void => {
    setRail("highlights");
    setFocusNoteId(annotationId);
  }, []);

  /** Aynı liste tekrar gelirse render döngüsü açmasın. */
  const handleLinkedChange = useCallback((ids: number[]): void => {
    setLinkedIds((current) =>
      current.length === ids.length && current.every((id, index) => id === ids[index]) ? current : ids,
    );
  }, []);

  const dismissNotice = useCallback((): void => setNotice(null), []);

  /** Okunmamış belge kaydırılmaya başlanınca "okuyorum" olur. */
  const markReading = useCallback((): void => {
    if (detail.document.read_state !== "unread") return;
    void fetch(`/api/documents/${detail.document.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ readState: "reading" }),
    })
      .then((response) => (response.ok ? (response.json() as Promise<DocumentDetail>) : null))
      .then((next) => {
        if (next) setDetail(next);
      })
      .catch(() => undefined);
  }, [detail.document.id, detail.document.read_state, setDetail]);

  const askWithQuote = useCallback((quote: string): void => {
    setPendingQuote(quote);
    setRail("chat");
  }, []);

  /** Vurguya git: metinde konumuna kaydır ve kısa süre yanıp sönsün. */
  const goToAnnotation = (id: number): void => {
    const element = document.getElementById(`ann-${id}`);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    element.classList.add("hl-flash");
    setTimeout(() => element.classList.remove("hl-flash"), 1600);
  };

  async function undoDelete(): Promise<void> {
    setUndoError(null);
    try {
      const response = await fetch(`/api/documents/${detail.document.id}`, { method: "POST" });
      if (!response.ok) throw new Error(t("Geri alınamadı"));
      notifyFoldersChanged();
      setDeleted(false);
    } catch {
      setUndoError(t("Geri alınamadı — arşivden tekrar dene"));
    }
  }

  if (deleted) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-stone-200 bg-white/70 px-6 py-12 text-center dark:border-stone-800 dark:bg-stone-900/35">
        <p className="text-sm text-stone-600 dark:text-stone-400">
          <strong className="text-stone-900 dark:text-stone-100">{detail.document.title}</strong> {" "}{t("silindi.")}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void undoDelete()}
            autoFocus
            className="min-h-[40px] rounded-lg bg-stone-900 px-4 text-sm font-medium text-white hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
          >
            {t("Geri al")}</button>
          <button
            type="button"
            onClick={() => router.push("/history")}
            className="min-h-[40px] rounded-lg border border-stone-300 px-4 text-sm hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
          >
            {t("Arşive dön")}</button>
        </div>
        {undoError ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {undoError}
          </p>
        ) : null}
        <p className="text-[11px] text-stone-500 dark:text-stone-400">
          {t("Bu pencere kapanınca arşive dönersin; doküman çöpte kalır.")}</p>
      </div>
    );
  }

  return (
    <div
      className={`mx-auto flex w-full justify-center gap-8 transition-[max-width] duration-300 ${
        rail ? "max-w-6xl" : "max-w-5xl"
      }`}
    >
      <div className="flex w-full min-w-0 max-w-3xl flex-col gap-4 md:gap-6">
        {statusError ? (
          <p role="alert" className="no-print rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            {t("Durum bilgisi alınamıyor (sunucuya erişilemiyor). Belge ve kayıtlı çıktılar güvende.")}</p>
        ) : null}

        <ReadingProgress
          key={detail.document.id}
          documentId={detail.document.id}
          onStarted={markReading}
        />

        <DocHeader
          detail={detail}
          folders={folders}
          onChange={setDetail}
          rail={rail}
          onRailToggle={toggleRail}
          highlightCount={annotations.length}
          onDeleted={() => setDeleted(true)}
          exportSlotRef={setExportSlot}
        />

        <SummaryCard detail={detail} onRetry={(jobId) => void retrySummary(jobId)} />

        <AiActions
          detail={detail}
          selection={selection}
          onSelectionChange={setSelection}
          onJobsChange={(jobs: JobRow[]) => {
            setDetail({ ...detail, jobs });
            void refresh();
          }}
          onNotice={(message) => setNotice(message || null)}
          onSummaryRequested={() => setTab("summary")}
        />

        <ContentTabs
          detail={detail}
          tab={tab}
          onTabChange={setTab}
          exportSlot={exportSlot}
          summaryLevel={selection.summaryLevel}
          onSummaryLevelChange={(level: SummaryLevel) => setSelection((prev) => ({ ...prev, summaryLevel: level }))}
          onNotice={(message) => setNotice(message || null)}
          onEditChange={(edit) => setDetail({ ...detail, edit })}
          onAskWithQuote={askWithQuote}
          annotations={annotationStore}
          onFocusNote={focusNote}
          onLinkedChange={handleLinkedChange}
        />
      </div>

      <Toast message={notice} onDismiss={dismissNotice} />

      {rail ? (
        <RightRail
          tab={rail}
          onTabChange={setRail}
          onClose={() => setRail(null)}
          badges={{
            note: detail.document.note ? "•" : undefined,
            highlights: annotations.length > 0 ? String(annotations.length) : undefined,
          }}
        >
          {rail === "note" ? (
            <NotesPanel
              key={detail.document.id}
              documentId={detail.document.id}
              initialNote={detail.document.note}
              initialUpdatedAt={detail.document.note_updated_at}
            />
          ) : null}
          {rail === "highlights" ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AnnotationList
                annotations={annotations}
                focusNoteId={focusNoteId}
                onUpdate={(id, patch) => updateAnnotation(id, patch)}
                onRemove={(id) => removeAnnotation(id)}
                onGoTo={goToAnnotation}
                onAsk={askWithQuote}
                linkedIds={linkedIds}
              />
            </div>
          ) : null}
          {rail === "chat" ? (
            <ChatPanel
              documentId={detail.document.id}
              pendingQuote={pendingQuote}
              onQuoteConsumed={() => setPendingQuote(null)}
            />
          ) : null}
        </RightRail>
      ) : null}
    </div>
  );
}
