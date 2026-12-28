const COLOURS = {
  teal: "var(--color-fs-teal)",
  magenta: "var(--color-fs-magenta)",
  mint: "var(--color-fs-mint)",
} as const;

export type HouseColour = keyof typeof COLOURS;

/** A house that isn't there yet is a dotted outline, one where something is
 *  happening has its lights on, and a finished one is coloured in. */
export type HouseLook = "planned" | "lit" | HouseColour;

export function MiniHouse({ look, className = "" }: { look: HouseLook; className?: string }) {
  const coloured = look !== "planned" && look !== "lit";
  return (
    <svg viewBox="0 0 48 44" aria-hidden="true" className={`block shrink-0 ${className}`}>
      <path
        d="M6 43 L7 19 L24 4 L42 18 L42 43"
        fill={coloured ? COLOURS[look] : "#fff"}
        stroke="#231E23"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={look === "planned" ? "2 5" : undefined}
      />
      {look === "planned" ? null : (
        <path
          d="M18 24 L30 24 L30 34 L18 34 Z"
          fill={coloured ? "#fff" : "#F6DD8F"}
          stroke="#231E23"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
