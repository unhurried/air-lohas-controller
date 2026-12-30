type ToggleSwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function ToggleSwitch({ label, checked, onChange }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="grid h-11 w-12 shrink-0 place-items-center"
    >
      <span
        className={`block h-[25px] w-[42px] rounded-full p-[3px] transition-colors ${
          checked ? "bg-text" : "bg-text/20"
        }`}
      >
        <span
          className={`block size-[19px] rounded-full bg-surface transition-transform ${
            checked ? "translate-x-[17px]" : ""
          }`}
        />
      </span>
    </button>
  );
}
