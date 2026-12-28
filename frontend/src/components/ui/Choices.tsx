import type { ReactNode } from "react";

/** A small set of answers, shown as large targets. */
export function Choices<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: ReactNode;
  name: string;
  options: ReadonlyArray<{ value: T; label: string; detail?: string }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-3 font-bold text-text-1">{legend}</legend>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-12 flex-1 cursor-pointer flex-col justify-center rounded-xl border-2 px-4 py-2.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${value === o.value ? "border-teal-700 bg-fs-mint" : "border-ink-200 bg-card hover:border-ink-400"}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className="font-bold leading-snug text-text-1">{o.label}</span>
            {o.detail ? <span className="text-[0.9375rem] leading-snug text-text-2">{o.detail}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
