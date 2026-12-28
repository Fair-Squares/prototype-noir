/** One little house per step. A house is coloured in once its step is done, and
 *  has its lights on while the visitor is there. */

const COLOURS = ["var(--color-fs-teal)", "var(--color-fs-magenta)", "var(--color-fs-mint)", "var(--color-fs-teal)", "var(--color-fs-magenta)"];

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
              <svg viewBox="0 0 48 44" className="block h-8 w-9">
                <path
                  d="M6 43 L7 19 L24 4 L42 18 L42 43"
                  fill={done ? COLOURS[i % COLOURS.length] : "#fff"}
                  stroke="#231E23"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={done || here ? undefined : "2 5"}
                />
                {done || here ? (
                  <path
                    d="M18 24 L30 24 L30 34 L18 34 Z"
                    fill={here ? "#F6DD8F" : "#fff"}
                    stroke="#231E23"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                ) : null}
              </svg>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
