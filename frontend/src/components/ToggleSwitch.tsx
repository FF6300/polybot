import clsx from "clsx";

export function ToggleSwitch({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-3 text-sm font-medium text-[#101828]"
    >
      <span
        className={clsx("relative inline-flex h-6 w-11 rounded-full border transition", {
          "border-[#1652f0] bg-[#1652f0]": checked,
          "border-[#d0d5dd] bg-[#f2f4f7]": !checked
        })}
      >
        <span
          className={clsx("absolute top-0.5 h-5 w-5 rounded-full bg-white transition", checked ? "left-5" : "left-0.5")}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}
