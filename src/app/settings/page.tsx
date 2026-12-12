import { getT } from "@/lib/i18n/server";
import { AgentRunnerCard } from "@/components/AgentRunnerCard";
import { AgentSettings } from "@/components/AgentSettings";
import { AutoSummaryCard } from "@/components/AutoSummaryCard";
import { BackupCard } from "@/components/BackupCard";
import { BookmarkletCard } from "@/components/BookmarkletCard";
import { getDb } from "@/lib/db/connection";
import { isAutoSummaryEnabled } from "@/lib/jobs/autoSummary";
import { getSummaryLanguage } from "@/lib/ai/summaryLanguage";
import { LanguageSelect } from "@/components/LanguageSelect";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Ayarlar · Readflow") };
}

export default async function SettingsPage() {
  const t = await getT();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.025em]">{t("Ayarlar")}</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          {t("İçerik gönderme, otomatik özet, yedekleme ve yapay zekâ seçimi.")}</p>
      </header>
      <BookmarkletCard />
      <AutoSummaryCard initialEnabled={isAutoSummaryEnabled(getDb())} initialLanguage={getSummaryLanguage(getDb())} />
      <BackupCard />
      <AgentRunnerCard />
      <AgentSettings />
      <section className="rounded-2xl border border-stone-200 bg-white/70 p-2 dark:border-stone-800 dark:bg-stone-900/35">
        <LanguageSelect />
      </section>
    </div>
  );
}
