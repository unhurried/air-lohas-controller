"use client";

import { startTransition, useState } from "react";
import {
  ROOM_NAMES,
  type AirconReservation,
  type AirconSettings,
  type RoomName,
} from "@/lib/aircon-types";
import { clampOffset, clampTemperature } from "@/lib/aircon-settings";
import { Icon } from "@/components/icon";
import { ReservationItem } from "@/components/reservation-item";

const DEFAULT_RESERVATION_TIME = "07:00";

type ReservationsFormProps = {
  currentSettings: AirconSettings;
  initialReservations: AirconReservation[];
  addReservation: (formData: FormData) => Promise<void>;
  updateReservation: (formData: FormData) => Promise<void>;
  toggleReservation: (formData: FormData) => Promise<void>;
  deleteReservation: (formData: FormData) => Promise<void>;
};

function toUpdateFormData(
  reservationId: string,
  settings: AirconSettings,
  time: string,
): FormData {
  const formData = new FormData();
  formData.set("reservationId", reservationId);
  formData.set("reservationTime", time);
  formData.set("mode", settings.mode);
  formData.set("baseTemperature", String(settings.baseTemperature));

  ROOM_NAMES.forEach((room) => {
    formData.set(`room-${room}`, String(settings.roomOffsets[room]));
  });

  return formData;
}

export function ReservationsForm({
  currentSettings,
  initialReservations,
  addReservation,
  updateReservation,
  toggleReservation,
  deleteReservation,
}: ReservationsFormProps) {
  const [reservations, setReservations] = useState(initialReservations);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [prevInitialReservations, setPrevInitialReservations] = useState(initialReservations);

  if (prevInitialReservations !== initialReservations) {
    setPrevInitialReservations(initialReservations);
    setReservations(initialReservations);
  }

  const toggleExpand = (reservationId: string) => {
    if (expandedId === reservationId) {
      setExpandedId(null);
    } else {
      setExpandedId(reservationId);
    }
  };

  const persistReservation = (nextReservation: AirconReservation) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(nextReservation.time)) {
      return;
    }

    startTransition(() => {
      void updateReservation(
        toUpdateFormData(
          nextReservation.id,
          nextReservation.settings,
          nextReservation.time,
        ),
      );
    });
  };

  const updateEditedReservation = (
    reservationId: string,
    updater: (reservation: AirconReservation) => AirconReservation,
  ) => {
    const currentReservation = reservations.find(
      (reservation) => reservation.id === reservationId,
    );

    if (!currentReservation) {
      return;
    }

    const nextReservation = updater(currentReservation);

    setReservations((previous) =>
      previous.map((reservation) =>
        reservation.id === reservationId ? nextReservation : reservation,
      ),
    );

    persistReservation(nextReservation);
  };

  const updateEditMode = (reservationId: string, mode: AirconSettings["mode"]) => {
    updateEditedReservation(reservationId, (reservation) => ({
      ...reservation,
      settings: { ...reservation.settings, mode },
    }));
  };

  const updateEditBaseTemperature = (reservationId: string, baseTemperature: number) => {
    updateEditedReservation(reservationId, (reservation) => ({
      ...reservation,
      settings: {
        ...reservation.settings,
        baseTemperature: clampTemperature(baseTemperature),
      },
    }));
  };

  const updateEditRoomOffset = (reservationId: string, room: RoomName, offset: number) => {
    updateEditedReservation(reservationId, (reservation) => ({
      ...reservation,
      settings: {
        ...reservation.settings,
        roomOffsets: {
          ...reservation.settings.roomOffsets,
          [room]: clampOffset(offset),
        },
      },
    }));
  };

  const updateEditTime = (reservationId: string, time: string) => {
    updateEditedReservation(reservationId, (reservation) => ({
      ...reservation,
      time,
    }));
  };

  const createReservation = () => {
    const id = crypto.randomUUID();

    setReservations((previous) => [
      ...previous,
      {
        id,
        time: DEFAULT_RESERVATION_TIME,
        enabled: true,
        settings: currentSettings,
      },
    ]);
    setExpandedId(id);

    const formData = new FormData();
    formData.set("reservationId", id);
    formData.set("reservationTime", DEFAULT_RESERVATION_TIME);

    startTransition(() => {
      void addReservation(formData);
    });
  };

  const setReservationEnabled = (reservationId: string, enabled: boolean) => {
    setReservations((previous) =>
      previous.map((reservation) =>
        reservation.id === reservationId ? { ...reservation, enabled } : reservation,
      ),
    );

    const formData = new FormData();
    formData.set("reservationId", reservationId);
    formData.set("enabled", String(enabled));

    startTransition(() => {
      void toggleReservation(formData);
    });
  };

  const removeReservation = (reservationId: string) => {
    setReservations((previous) =>
      previous.filter((reservation) => reservation.id !== reservationId),
    );

    if (expandedId === reservationId) {
      setExpandedId(null);
    }

    const formData = new FormData();
    formData.set("reservationId", reservationId);

    startTransition(() => {
      void deleteReservation(formData);
    });
  };

  const sortedReservations = [...reservations].sort((a, b) =>
    a.time.localeCompare(b.time),
  );

  return (
    <div className="space-y-1.5">
      {sortedReservations.length === 0 && (
        <p className="px-1.5 py-4 text-sub">予約はありません。</p>
      )}

      {sortedReservations.map((reservation) => (
        <ReservationItem
          key={reservation.id}
          reservation={reservation}
          isExpanded={expandedId === reservation.id}
          onToggleExpand={() => toggleExpand(reservation.id)}
          onEnabledChange={(enabled) =>
            setReservationEnabled(reservation.id, enabled)
          }
          onTimeChange={(time) => updateEditTime(reservation.id, time)}
          onModeChange={(mode) => updateEditMode(reservation.id, mode)}
          onBaseTemperatureChange={(baseTemperature) =>
            updateEditBaseTemperature(reservation.id, baseTemperature)
          }
          onRoomOffsetChange={(room, offset) =>
            updateEditRoomOffset(reservation.id, room, offset)
          }
          onDelete={() => removeReservation(reservation.id)}
        />
      ))}

      <button
        type="button"
        onClick={createReservation}
        className="flex h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl bg-surface font-semibold"
      >
        <Icon name="plus" />
        予約を追加
      </button>

      <p className="px-1.5 py-1 text-xs text-sub">
        予約は毎日その時刻に適用されます。
      </p>
    </div>
  );
}
