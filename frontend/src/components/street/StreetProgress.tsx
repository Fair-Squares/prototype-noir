import { MiniHouse, type HouseColour } from "./MiniHouse";

/** One little house per step. A house is coloured in once its step is done, and
 *  has its lights on while the visitor is there. */

const COLOURS: readonly HouseColour[] = ["teal", "magenta", "mint", "teal", "magenta"];

export function StreetProgress({
  steps,
  current,
}: {
  steps: readonly string[];
  /** Zero-based; steps.length once everything is done. */
  current: number;
}) {
  const label =
    current >= steps.length
      ? "All steps done"
      : `Step ${current + 1} of ${steps.length}: ${steps[current]}`;
  return (
    <div>
      <p className="sr-only">{label}</p>
      <ol aria-hidden="true" className="flex max-w-md border-b-2 border-text-1">
        {steps.map((step, i) => {
          const done = i < current;
          const here = i === current;
          return (
            <li key={step} className="flex flex-1 flex-col items-center">
              <span
                className={`mb-1 text-[0.8125rem] leading-tight ${here ? "font-bold text-text-1" : "text-text-2 max-sm:invisible"}`}
              >
                {step}
              </span>
              <MiniHouse look={done ? COLOURS[i % COLOURS.length] : here ? "lit" : "planned"} className="h-8 w-9" />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
