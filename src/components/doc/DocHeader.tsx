"use client";

import { useT } from "@/lib/i18n/client";

import { useEffect, useRef, useState } from "react";
import type { FolderRow } from "@/lib/db/repo/folders";
import type { DocumentDetail } from "@/lib/documents/service";
import { mutateJson } from "@/lib/client/api";
import { formatAuthorByline } from "@/lib/text/author";
import { ChatIcon, HighlightIcon, NoteIcon, StarIcon } from "@/components/Icons";
import type { RailTab } from "./RightRail";
import { ReadStateControl } from "./ReadStateControl";
import { notifyFoldersChanged } from "@/lib/client/events";

export function DocHeader({
  detail,
  folders,
  onChange,
  rail,
  onRailToggle,
  highlightCount,
  onDeleted,
  exportSlotRef,
}: {
  detail: DocumentDetail;
  folders: FolderRow[];
  onChange: (next: DocumentDetail) => void;
  rail: RailTab | null;
  onRailToggle: (tab: RailTab) => void;
  highlightCount: number;
  onDeleted: () => void;
  /** Etkin sekmenin dışa aktarma menüsü buraya yerleşir. */
  exportSlotRef: (element: HTMLElement | null) => void;
}) {
  const t = useT();
  const doc = detail.document;
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const moreRef = useRef<HTMLDetailsElement>(null);

  // Native <details> dışa tıklamada ve Esc'te kendiliğinden kapanmaz.
  useEffect(() => {
    const close = () => moreRef.current?.removeAttribute("open");
    const onPointerDown = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !moreRef.current?.hasAttribute("open")) return;
      event.preventDefault();
      close();
      moreRef.current.querySelector("summary")?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function patch(body: Record<string, unknown>): Promise<boolean> {
    setError(null);
    try {
      const next = await mutateJson<DocumentDetail>(`/api/documents/${doc.id}`, "PATCH", body);
      onChange(next);
      if ("folderId" in body) notifyFoldersChanged();
      return true;
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : "Kaydedilemedi");
      return false;
    }
  }

  async function saveTags(next: string[]): Promise<void> {
    setError(null);
    try {
      const body = await mutateJson<{ tags: string[] }>(`/api/documents/${doc.id}/tags`, "PUT", {
        tags: next,
      });
      onChange({ ...detail, tags: body.tags });
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : t("Etiket kaydedilemedi"));
    }
  }

  /**
   * Silme geri alınabilir olduğu için onay penceresi sorulmaz: doküman çöpe
   * taşınır, sayfa "Geri al" kartına döner.
   */
  async function remove(): Promise<void> {
    setError(null);
    try {
      await mutateJson(`/api/documents/${doc.id}`, "DELETE");
      notifyFoldersChanged();
      onDeleted();
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : "Silinemedi");
    }
  }

  const metaParts: string[] = [];
  if (doc.author) metaParts.push(formatAuthorByline(doc.author));
  const archivedAt = t("Arşiv: {0}", doc.created_at.slice(0, 10));
  metaParts.push(doc.published_at ? t("Yayın: {0}", doc.published_at.slice(0, 10)) : archivedAt);

  const closeMenu = (): void => {
    moreRef.current?.removeAttribute("open");
    moreRef.current?.querySelector("summary")?.focus();
  };
  const menuItemClass =
    "flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800";

  return (
    <header className="flex flex-col gap-3 border-b border-stone-200 pb-4 dark:border-stone-800">
      {/* Başlık ile araç grubu aynı satıra sığmazsa grup alt satıra iner:
          shrink-0 grup başlığı tek kelimelik sütuna sıkıştırmasın. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <h1 className="min-w-0 flex-1 basis-[20ch] max-w-[34ch] text-2xl font-semibold leading-[1.18] tracking-[-0.028em] md:text-3xl">
          {doc.title}
        </h1>
        <div className="no-print flex w-full min-w-0 items-center gap-0.5 sm:w-auto sm:gap-1 sm:pt-0.5">
          <button
            type="button"
            onClick={() => void patch({ favorite: doc.favorite === 0 })}
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-stone-200/70 dark:hover:bg-stone-800"
            title={doc.favorite ? t("Favoriden çıkar") : t("Favoriye ekle")}
            aria-pressed={doc.favorite === 1}
            aria-label={doc.favorite ? t("Favoriden çıkar") : t("Favoriye ekle")}
          >
            <StarIcon filled={doc.favorite === 1} className={doc.favorite ? "text-amber-500" : "text-stone-400"} />
          </button>
          <button
            type="button"
            onClick={() => onRailToggle("note")}
            data-rail-trigger="note"
            aria-expanded={rail === "note"}
            className={`flex h-10 min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm hover:bg-stone-200/70 dark:hover:bg-stone-800 sm:px-3 ${
              rail === "note" ? "bg-stone-200/80 font-medium dark:bg-stone-800" : "text-stone-600 dark:text-stone-300"
            }`}
            title={t("Kişisel notu aç/kapat")}
          >
            <NoteIcon size={16} /> {" "}{t("Not")}{doc.note ? <span className="text-[10px] text-amber-600 dark:text-amber-400" aria-hidden>●</span> : null}
          </button>
          <button
            type="button"
            onClick={() => onRailToggle("highlights")}
            data-rail-trigger="highlights"
            aria-expanded={rail === "highlights"}
            className={`hidden h-10 min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm hover:bg-stone-200/70 dark:hover:bg-stone-800 sm:flex sm:px-3 ${
              rail === "highlights" ? "bg-stone-200/80 font-medium dark:bg-stone-800" : "text-stone-600 dark:text-stone-300"
            }`}
            title={t("Vurguları aç/kapat")}
          >
            <HighlightIcon size={16} /> {" "}{t("Vurgular")}{highlightCount > 0 ? (
              <span className="rounded-full bg-stone-200 px-1.5 text-[10px] tabular-nums text-stone-700 dark:bg-stone-700 dark:text-stone-200">
                {highlightCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => onRailToggle("chat")}
            data-rail-trigger="chat"
            aria-expanded={rail === "chat"}
            className={`flex h-10 min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm hover:bg-stone-200/70 dark:hover:bg-stone-800 sm:px-3 ${
              rail === "chat" ? "bg-stone-200/80 font-medium dark:bg-stone-800" : "text-stone-600 dark:text-stone-300"
            }`}
            title={t("Belgeyle ilgili soru sor")}
          >
            <ChatIcon size={16} /> {" "}{t("AI'a sor")}</button>
          <details ref={moreRef} className="group relative ml-auto">
            <summary className="flex h-10 cursor-pointer list-none items-center rounded-lg px-2.5 text-sm text-stone-600 marker:hidden hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100 sm:px-3">
              {t("Diğer")}</summary>
            <div className="absolute right-0 top-11 z-20 max-h-[70dvh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-stone-200 bg-white p-1.5 shadow-[0_14px_38px_rgba(28,25,23,0.14)] dark:border-stone-700 dark:bg-stone-900">
              <button
                type="button"
                className={`${menuItemClass} sm:hidden`}
                onClick={() => {
                  closeMenu();
                  onRailToggle("highlights");
                }}
              >
                <HighlightIcon size={16} /> {t("Vurgular")}
                {highlightCount > 0 ? <span className="ml-auto text-xs tabular-nums text-stone-500">{highlightCount}</span> : null}
              </button>
              <label className="flex min-h-[40px] items-center gap-2 px-3 text-sm">
                <span>{t("Klasör:")}</span>
                <select
                  value={doc.folder_id === null ? "" : String(doc.folder_id)}
                  onChange={(event) =>
                    void patch({ folderId: event.target.value === "" ? null : Number(event.target.value) })
                  }
                  className="min-h-[36px] min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                >
                  <option value="">{t("Klasörsüz")}</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={String(folder.id)}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </label>
              <form
                className="flex min-h-[44px] items-center px-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = tagInput.trim();
                  if (!value) return;
                  setTagInput("");
                  void saveTags([...detail.tags, value]);
                }}
              >
                <input
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  placeholder={t("+ etiket")}
                  aria-label={t("Etiket ekle")}
                  className="min-h-[36px] w-full rounded-md border border-stone-300 bg-transparent px-2 text-sm placeholder:text-stone-500 dark:border-stone-700 dark:placeholder:text-stone-400"
                />
              </form>
              <div ref={exportSlotRef} />
              <div className="my-1 border-t border-stone-200 dark:border-stone-700" />
              <button
                type="button"
                onClick={() => void remove()}
                className="flex min-h-[38px] w-full items-center rounded-lg px-3 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                {t("Dokümanı sil")}</button>
              <p className="px-3 pb-1 pt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                {t("Geri alınabilir")}{doc.published_at ? ` · ${archivedAt}` : ""}</p>
            </div>
          </details>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs text-stone-600 dark:text-stone-400">
        {doc.source_url ? (
          <a
            href={doc.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {doc.source_domain ?? doc.source_url}
          </a>
        ) : (
          <span>{t("Yapıştırılan metin")}</span>
        )}
        {metaParts.map((part, index) => (
          <span key={index} className="flex items-center gap-3">
            {index === 0 && doc.source_url ? <span className="hidden sm:inline" aria-hidden>·</span> : null}
            {index > 0 ? <span className="hidden sm:inline" aria-hidden>·</span> : null}
            {part}
          </span>
        ))}
        <span className="sm:ml-auto">
          <ReadStateControl
            value={doc.read_state}
            onChange={(next) => void patch({ readState: next })}
          />
        </span>
      </div>

      {detail.tags.length > 0 ? (
        <div className="no-print flex flex-wrap items-center gap-1.5">
          {detail.tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded-full bg-stone-200/80 pl-2.5 text-xs text-stone-600 dark:bg-stone-700/70 dark:text-stone-300"
            >
              {tag}
              <button
                type="button"
                className="flex h-7 w-7 items-center justify-center text-stone-500 hover:text-red-500"
                onClick={() => void saveTags(detail.tags.filter((candidate) => candidate !== tag))}
                aria-label={t("{0} etiketini kaldır", tag)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </header>
  );
}
