"use client";

import { startTransition, useState } from "react";
import {
  ROOM_NAMES,
  type AirconSettings,
  type RoomName,
} from "@/lib/aircon-types";
import { clampOffset, clampTemperature } from "@/lib/aircon-settings";
import { MainTemperatureCard } from "@/components/aircon/main-temperature-card";
import { RoomTemperatureList } from "@/components/aircon/room-temperature-list";

type SettingsFormProps = {
  initialSettings: AirconSettings;
  updateSettings: (formData: FormData) => Promise<void>;
};

function toFormData(settings: AirconSettings): FormData {
  const formData = new FormData();
  formData.set("mode", settings.mode);
  formData.set("baseTemperature", String(settings.baseTemperature));

  ROOM_NAMES.forEach((room) => {
    formData.set(`room-${room}`, String(settings.roomOffsets[room]));
  });

  return formData;
}

export function SettingsForm({
  initialSettings,
  updateSettings,
}: SettingsFormProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [prevInitialSettings, setPrevInitialSettings] = useState(initialSettings);

  if (prevInitialSettings !== initialSettings) {
    setPrevInitialSettings(initialSettings);
    setSettings(initialSettings);
  }

  const saveSettings = (nextSettings: AirconSettings) => {
    startTransition(() => {
      void updateSettings(toFormData(nextSettings));
    });
  };

  const updateMode = (mode: AirconSettings["mode"]) => {
    const nextSettings: AirconSettings = {
      ...settings,
      mode,
    };

    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  const updateBaseTemperature = (baseTemperature: number) => {
    const clampedTemperature = clampTemperature(baseTemperature);
    const nextSettings: AirconSettings = {
      ...settings,
      baseTemperature: clampedTemperature,
    };

    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  const updateRoomOffset = (room: RoomName, offset: number) => {
    const nextSettings: AirconSettings = {
      ...settings,
      roomOffsets: {
        ...settings.roomOffsets,
        [room]: clampOffset(offset),
      },
    };

    setSettings(nextSettings);
    saveSettings(nextSettings);
  };

  return (
    <div className="grid gap-2 pc:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] pc:gap-4">
      <MainTemperatureCard
        mode={settings.mode}
        baseTemperature={settings.baseTemperature}
        onModeChange={updateMode}
        onBaseTemperatureChange={updateBaseTemperature}
      />

      <div className="rounded-[20px] bg-surface py-[3px] pr-1.5 pl-4 pc:rounded-3xl pc:py-1.5 pc:pr-3.5 pc:pl-6">
        <RoomTemperatureList
          variant="home"
          baseTemperature={settings.baseTemperature}
          offsets={settings.roomOffsets}
          onChange={updateRoomOffset}
        />
      </div>
    </div>
  );
}
