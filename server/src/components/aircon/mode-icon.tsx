import type { AirconMode } from "@/lib/aircon-types";
import { Icon } from "@/components/icon";

type ModeIconProps = {
  mode: AirconMode;
  className?: string;
};

export function ModeIcon({ mode, className }: ModeIconProps) {
  return <Icon name={mode === "-" ? "off" : mode} className={className} />;
}
