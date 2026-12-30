import type { MouseEvent } from "react";
import { Icon } from "@/components/icon";

type TimeFieldProps = {
  label: string;
  /** HH:mm（24時間表記） */
  value: string;
  onChange: (value: string) => void;
};

/** マウスでは入力欄を押しても時刻選択が開かないため、明示的に開く。 */
function openPicker(event: MouseEvent<HTMLInputElement>) {
  if (!window.matchMedia("(pointer: fine)").matches) {
    return;
  }

  try {
    event.currentTarget.showPicker();
  } catch {
    // 時刻選択を開けないブラウザでは、キーボードでの入力だけになる
  }
}

/**
 * OS 標準の時刻入力。`<input type="time">` の表示は端末の設定によって12時間表記になり、
 * ページ側から変えられないため、透明にして重ね、表示は常に24時間表記の文字で行う。
 */
export function TimeField({ label, value, onChange }: TimeFieldProps) {
  return (
    <div className="relative flex h-10 items-center gap-2.5 rounded-[11px] bg-soft px-3 outline-offset-1 hover:bg-line has-focus-visible:outline-2">
      <span aria-hidden="true" className="text-[17px] tabular-nums">
        {value}
      </span>
      <Icon name="clock" className="size-4 text-sub" />
      <input
        type="time"
        step={60}
        aria-label={label}
        value={value}
        onClick={openPicker}
        onChange={(event) => {
          // 端末側の「消去」では空になるため、元の時刻のままにする
          if (event.target.value) {
            onChange(event.target.value);
          }
        }}
        className="absolute inset-0 size-full cursor-pointer text-[17px] opacity-0"
      />
    </div>
  );
}
