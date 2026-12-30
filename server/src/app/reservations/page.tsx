import { revalidatePath } from "next/cache";
import Link from "next/link";
import type { AirconReservation } from "@/lib/aircon-types";
import {
  getAppState,
  getReservations,
  parseSettingsFromFormData,
  saveReservations,
} from "@/lib/aircon-settings";
import { ReservationsForm } from "@/components/reservations-form";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import { Icon } from "@/components/icon";
import { PageShell } from "@/components/page-shell";
import { rescheduleReservation } from "@/lib/aircon-cron";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

export default async function ReservationsPage() {
  const { currentSettings, reservations } = await getAppState();

  async function addReservation(formData: FormData) {
    "use server";

    const reservationTimeRaw = String(formData.get("reservationTime") ?? "");
    const reservationTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(reservationTimeRaw)
      ? reservationTimeRaw
      : "00:00";

    const { currentSettings: latestSettings, reservations: existingReservations } =
      await getAppState();

    // 追加直後の画面で続けて編集できるよう、ID は画面側で決めたものを使う
    const requestedId = String(formData.get("reservationId") ?? "");
    const isUsableId =
      UUID_PATTERN.test(requestedId) &&
      existingReservations.every((reservation) => reservation.id !== requestedId);

    const nextReservation: AirconReservation = {
      id: isUsableId ? requestedId : crypto.randomUUID(),
      time: reservationTime,
      enabled: true,
      settings: {
        mode: latestSettings.mode,
        baseTemperature: latestSettings.baseTemperature,
        roomOffsets: latestSettings.roomOffsets,
      },
    };

    await saveReservations([
      ...existingReservations,
      rescheduleReservation(nextReservation, new Date()),
    ]);

    revalidatePath("/reservations");
  }

  async function updateReservation(formData: FormData) {
    "use server";

    const reservationId = String(formData.get("reservationId") ?? "");
    const reservationTimeRaw = String(formData.get("reservationTime") ?? "");
    const reservationTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(reservationTimeRaw)
      ? reservationTimeRaw
      : "00:00";

    const settings = parseSettingsFromFormData(
      formData,
      currentSettings.roomOffsets,
    );

    const existingReservations = await getReservations();

    await saveReservations(
      existingReservations.map((reservation) => {
        if (reservation.id !== reservationId) {
          return reservation;
        }

        const nextReservation = { ...reservation, time: reservationTime, settings };

        return reservation.time === reservationTime
          ? nextReservation
          : rescheduleReservation(nextReservation, new Date());
      }),
    );

    revalidatePath("/reservations");
  }

  async function toggleReservation(formData: FormData) {
    "use server";

    const reservationId = String(formData.get("reservationId") ?? "");
    const enabled = String(formData.get("enabled") ?? "") === "true";
    const existingReservations = await getReservations();

    await saveReservations(
      existingReservations.map((reservation) =>
        reservation.id === reservationId ? { ...reservation, enabled } : reservation,
      ),
    );

    revalidatePath("/reservations");
  }

  async function deleteReservation(formData: FormData) {
    "use server";

    const reservationId = String(formData.get("reservationId") ?? "");
    const existingReservations = await getReservations();

    await saveReservations(
      existingReservations.filter((reservation) => reservation.id !== reservationId),
    );

    revalidatePath("/reservations");
  }

  return (
    <PageShell>
      <RefreshOnFocus />
      <RealtimeRefresh />
      <header className="grid h-[42px] grid-cols-[1fr_auto_1fr] items-center pc:mb-2 pc:h-14">
        <Link
          href="/"
          className="flex h-[42px] items-center gap-1 justify-self-start pr-2 text-base font-medium underline-offset-4 hover:underline pc:px-2.5 pc:text-lg"
        >
          <Icon name="back" className="size-[22px] pc:size-6" />
          戻る
        </Link>
        <h1 className="text-xl font-bold pc:text-2xl">予約設定</h1>
      </header>

      <ReservationsForm
        currentSettings={currentSettings}
        initialReservations={reservations}
        addReservation={addReservation}
        updateReservation={updateReservation}
        toggleReservation={toggleReservation}
        deleteReservation={deleteReservation}
      />
    </PageShell>
  );
}
