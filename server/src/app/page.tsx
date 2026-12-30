import { revalidatePath } from "next/cache";
import Link from "next/link";
import {
  getSettings,
  parseSettingsFromFormData,
  saveSettings,
} from "@/lib/aircon-settings";
import { SettingsForm } from "@/components/settings-form";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Icon } from "@/components/icon";
import { PageShell } from "@/components/page-shell";

export const dynamic = "force-dynamic";

export default async function Home() {
  const settings = await getSettings();

  async function updateSettings(formData: FormData) {
    "use server";

    const currentSettings = await getSettings();
    await saveSettings(
      parseSettingsFromFormData(formData, currentSettings.roomOffsets),
    );

    revalidatePath("/");
  }

  return (
    <PageShell>
      <RefreshOnFocus />
      <RealtimeRefresh />
      <header className="flex h-[42px] items-center justify-between pl-1.5 pc:mb-2 pc:h-14">
        <h1 className="text-xl font-bold pc:text-2xl">Air LOHAS</h1>
        <Link
          href="/reservations"
          className="flex h-[42px] items-center gap-1.5 px-1 text-base font-medium underline-offset-4 hover:underline pc:px-2.5 pc:text-lg"
        >
          <Icon name="clock" className="size-[22px] pc:size-6" />
          予約設定
        </Link>
      </header>

      <SettingsForm initialSettings={settings} updateSettings={updateSettings} />
    </PageShell>
  );
}
