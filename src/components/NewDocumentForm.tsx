"use client";

import { useT } from "@/lib/i18n/client";

import { useRouter } from "next/navigation";
import { FileTextIcon, LinkIcon } from "./Icons";
import { useMemo, useRef, useState } from "react";
import { looksLikeUrl } from "@/lib/types";

const ACCEPTED = ".pdf,.docx,.md,.markdown,.txt,.csv";

export function NewDocumentForm({ initialValue = "" }: { initialValue?: string }) {
  const t = useT();
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // URL engellendiğinde açılan kaçış yolu: sayfanın kaynağını elle yapıştır.
  const [pasteFor, setPasteFor] = useState<string | null>(null);
  const [pastedHtml, setPastedHtml] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const isUrl = useMemo(() => looksLikeUrl(value), [value]);

  async function open(response: Response): Promise<void> {
    const body = (await response.json()) as { id?: number; existing?: boolean; error?: string };
    if (!response.ok || !body.id) throw new Error(t(body.error ?? "İçerik kaydedilemedi"));
    router.push(`/doc/${body.id}${body.existing ? "?existing=1" : ""}`);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setPasteFor(null);
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(isUrl ? { url: trimmed } : { text: trimmed }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(t(body?.error ?? "İçerik kaydedilemedi"));
        // Site bizi engellediyse kullanıcı sayfayı kendi tarayıcısından getirebilir.
        if (isUrl) setPasteFor(trimmed);
        return;
      }
      await open(response);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t("Sunucuya ulaşılamadı"));
    } finally {
      setBusy(false);
    }
  }

  async function submitHtml(): Promise<void> {
    const html = pastedHtml.trim();
    if (!html || busy) return;
    setBusy(true);
    setError(null);
    try {
      await open(
        await fetch("/api/documents", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ html, sourceUrl: pasteFor ?? undefined }),
        }),
      );
    } catch (htmlError) {
      setError(htmlError instanceof Error ? htmlError.message : t("Sayfa kaynağı işlenemedi"));
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File, bulk = false): Promise<Response> {
    const form = new FormData();
    form.append("file", file);
    if (bulk) form.append("bulk", "1");
    return fetch("/api/documents", { method: "POST", body: form });
  }

  /** Tek dosya: belgeyi açar. Birden fazla: sırayla ekler, özet gösterir. */
  async function submitFiles(files: File[]): Promise<void> {
    if (busy || files.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setPasteFor(null);
    try {
      if (files.length === 1) {
        await open(await upload(files[0]));
        return;
      }
      const failed: string[] = [];
      for (const [index, file] of files.entries()) {
        setNotice(`${index + 1}/${files.length}: ${file.name}`);
        const response = await upload(file, true).catch(() => null);
        if (!response?.ok) failed.push(file.name);
      }
      setNotice(`${files.length - failed.length} belge eklendi.`);
      if (failed.length) setError(`Eklenemeyen: ${failed.join(", ")}`);
      router.refresh();
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : t("Dosya işlenemedi"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void submitFiles(Array.from(event.dataTransfer.files));
      }}
      className={`flex flex-col gap-3 rounded-xl border bg-white p-3 transition focus-within:border-stone-400 dark:bg-stone-900/35 sm:p-4 ${
        dragging
          ? "border-stone-500 bg-stone-100/80 dark:border-stone-500"
          : "border-stone-200 dark:border-stone-800"
      }`}
    >
      <textarea
        aria-label={t("Bağlantı veya metin")}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t("Bağlantı ekle, metin yapıştır veya dosya bırak…")}
        rows={3}
        className="w-full resize-y rounded-lg border-0 bg-transparent px-2 py-2 text-base leading-relaxed placeholder:text-stone-500 focus-visible:outline-stone-400 dark:placeholder:text-stone-400"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!value.trim() || busy}
          className="min-h-11 rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-40 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
        >
          {busy ? t("Alınıyor…") : t("Kaydet")}
        </button>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          className="min-h-11 rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          {t("Dosya seç")}</button>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED}
          multiple
          className="sr-only"
          aria-label={t("PDF, Word veya metin dosyaları")}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            void submitFiles(files);
          }}
        />
        {value.trim() ? (
          <span className="text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              {isUrl ? <LinkIcon size={14} /> : <FileTextIcon size={14} />}
              {isUrl ? t("Bağlantı olarak kaydedilecek") : t("Metin olarak kaydedilecek")}
            </span>
          </span>
        ) : (
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {t("PDF, Word veya metin dosyası")}</span>
        )}
      </div>

      {notice ? (
        <p role="status" className="text-sm text-stone-600 dark:text-stone-400">
          {notice}
        </p>
      ) : null}
      {error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

      {pasteFor ? (
        <div className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-stone-700 dark:bg-stone-900/50">
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t("Sayfayı tarayıcında aç,")}{" "}<strong>{t("sağ tık → Sayfa kaynağını görüntüle")}</strong> {" "}{t("(veya ⌘/Ctrl+U), tümünü kopyalayıp buraya yapıştır. Oturum ve bot koruması senin tarayıcında zaten çözülü.")}</p>
          <textarea
            value={pastedHtml}
            onChange={(event) => setPastedHtml(event.target.value)}
            rows={4}
            placeholder="<!doctype html>…"
            aria-label={t("Sayfa kaynağı (HTML)")}
            className="w-full resize-y rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-[11px] outline-none focus:border-stone-500 dark:border-stone-700 dark:bg-stone-950/40"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void submitHtml()}
              disabled={!pastedHtml.trim() || busy}
              className="min-h-[36px] rounded-lg bg-stone-900 px-3 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-40 dark:bg-stone-100 dark:text-stone-900"
            >
              {t("Kaynaktan ekle")}</button>
            <button
              type="button"
              onClick={() => {
                setPasteFor(null);
                setPastedHtml("");
              }}
              className="min-h-[36px] rounded-lg px-3 text-xs text-stone-600 hover:bg-stone-200/60 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              {t("Vazgeç")}</button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
