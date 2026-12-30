import { Icon } from "@/components/icon";

type StepButtonProps = {
  direction: "down" | "up";
  label: string;
  disabled: boolean;
  onClick: () => void;
};

/** 角丸の −/+ ボタン。見た目より上下左右に少し広い範囲で押せる。 */
export function StepButton({ direction, label, disabled, onClick }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="group grid h-11 w-[50px] shrink-0 place-items-center disabled:opacity-30"
    >
      <span className="grid h-[38px] w-12 place-items-center rounded-xl bg-soft group-enabled:group-hover:bg-line group-enabled:group-active:bg-line">
        <Icon name={direction === "down" ? "minus" : "plus"} className="size-5" />
      </span>
    </button>
  );
}
