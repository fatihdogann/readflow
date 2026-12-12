"use client";

import { useState } from "react";
import { mutateJson } from "@/lib/client/api";
import { useT } from "@/lib/i18n/client";

export function AutoSummaryCard({ initialEnabled }: { initialEnabled: boolean }) {
  const t = useT();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: boolean): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await mutateJson("/api/settings/auto-summary", "PUT", { enabled: next });
      setEnabled(next);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("Kaydedilemedi"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white/70 p-5 dark:border-stone-800 dark:bg-stone-900/35">
      <label className="flex cursor-pointer items-start gap-3 pb-1">
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy}
          onChange={(event) => void change(event.target.checked)}
          aria-describedby="auto-summary-help"
          className="mt-0.5 h-4 w-4 accent-stone-700"
        />
        <span className="text-sm font-semibold">{t("Yeni eklenenleri kendiliğinden özetle")}</span>
      </label>
      <p id="auto-summary-help" className="ml-7 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
        {t("Eklediğin metin seçili yapay zekâya gönderilir ve kullanım kotandan harcar. Çok kısa metinler ve toplu yüklemeler özetlenmez.")}
      </p>
      {error ? <p role="alert" className="ml-7 mt-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
    </section>
  );
}
