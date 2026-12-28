/**
 * The four house fronts of the street, drawn in the line style of the brand
 * illustrations: thick black outlines that wobble a little, flat colour, Dutch
 * gables. Every house shares one box, so they stand shoulder to shoulder on the
 * same ground line. The door and windows react through the .house styles in
 * globals.css.
 */
import type { StoryId } from "@/lib/people";

interface HouseDrawing {
  /** The front as one closed outline. */
  front: string;
  wall: string;
  /** Lines and shapes that only this house has. */
  extra?: React.ReactNode;
  door: { x: number; colour: string };
  windows: ReadonlyArray<{ x: number; y: number; w: number; h: number }>;
}

const INK = "#231E23";
const MINT = "var(--color-fs-mint)";
const TEAL = "var(--color-fs-teal)";
const MAGENTA = "var(--color-fs-magenta)";

const HOUSES: Record<StoryId, HouseDrawing> = {
  // Stepped gable
  saver: {
    front:
      "M1 416 L0 152 L30 151 L31 119 L58 118 L59 86 L88 85 L89 54 L171 55 L172 86 L201 86 L202 118 L229 119 L230 151 L260 152 L259 416 Z",
    wall: MINT,
    door: { x: 24, colour: MAGENTA },
    windows: [
      { x: 109, y: 78, w: 42, h: 50 },
      { x: 40, y: 164, w: 50, h: 62 },
      { x: 106, y: 164, w: 50, h: 62 },
      { x: 172, y: 164, w: 50, h: 62 },
    ],
  },
  // Pointed gable with a chimney
  "home-seeker": {
    front: "M1 416 L0 158 L130 42 L260 157 L259 416 Z",
    wall: TEAL,
    extra: (
      <path d="M190 97 L191 48 L222 49 L221 125" fill={MAGENTA} stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
    ),
    door: { x: 20, colour: "#fff" },
    windows: [
      { x: 108, y: 92, w: 44, h: 48 },
      { x: 40, y: 168, w: 54, h: 58 },
      { x: 166, y: 168, w: 54, h: 58 },
    ],
  },
  // Bell gable
  seller: {
    front:
      "M1 416 L0 172 C 38 170 52 150 57 118 C 62 74 92 48 130 47 C 169 48 199 74 203 118 C 208 150 223 170 260 172 L259 416 Z",
    wall: "#fff",
    door: { x: 22, colour: TEAL },
    windows: [
      { x: 105, y: 76, w: 50, h: 58 },
      { x: 34, y: 180, w: 44, h: 50 },
      { x: 108, y: 164, w: 46, h: 66 },
      { x: 184, y: 180, w: 44, h: 50 },
    ],
  },
  // Straight cornice above a plastered ground floor
  council: {
    front: "M1 416 L0 92 L260 93 L259 416 Z",
    wall: MAGENTA,
    extra: (
      <>
        <path d="M1 236 L259 235 L259 416 L1 416 Z" fill="#fff" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M-4 93 L-2 68 L262 69 L264 94 Z" fill={MINT} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M86 68 L131 42 L175 69" fill={MAGENTA} stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      </>
    ),
    door: { x: 28, colour: MINT },
    windows: [
      { x: 32, y: 120, w: 50, h: 82 },
      { x: 105, y: 120, w: 50, h: 82 },
      { x: 178, y: 120, w: 50, h: 82 },
    ],
  },
};

const DOOR_TOP = 256;
const DOOR_WIDTH = 78;

export function House({ id, className }: { id: StoryId; className?: string }) {
  const { front, wall, extra, door, windows } = HOUSES[id];
  const { x } = door;
  // The council's floor band is drawn before the windows, the chimney behind the roof.
  const extraBehind = id === "home-seeker";
  return (
    <svg viewBox="0 0 260 420" overflow="visible" className={className} aria-hidden="true">
      {extraBehind ? extra : null}
      <path d={front} fill={wall} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      {extraBehind ? null : extra}
      {windows.map((w) => (
        <g key={`${w.x}-${w.y}`} stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path
            className="house-window"
            fill="#fff"
            d={`M${w.x} ${w.y + 1} L${w.x + w.w} ${w.y} L${w.x + w.w - 1} ${w.y + w.h} L${w.x + 1} ${w.y + w.h - 1} Z`}
          />
          <path
            fill="none"
            d={`M${w.x + w.w / 2} ${w.y + 1} L${w.x + w.w / 2 - 1} ${w.y + w.h - 1} M${w.x + 1} ${w.y + w.h * 0.4} L${w.x + w.w - 1} ${w.y + w.h * 0.42}`}
          />
        </g>
      ))}
      <path
        d={`M${x} 416 L${x + 1} ${DOOR_TOP} L${x + DOOR_WIDTH} ${DOOR_TOP + 1} L${x + DOOR_WIDTH} 416 Z`}
        fill={INK}
        stroke={INK}
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <g className="house-door" stroke={INK} strokeLinejoin="round" strokeLinecap="round">
        <path
          d={`M${x} 416 L${x + 1} ${DOOR_TOP} L${x + DOOR_WIDTH} ${DOOR_TOP + 1} L${x + DOOR_WIDTH} 416 Z`}
          fill={door.colour}
          strokeWidth="6"
        />
        <path
          d={`M${x + 20} ${DOOR_TOP + 21} L${x + DOOR_WIDTH - 20} ${DOOR_TOP + 20} L${x + DOOR_WIDTH - 21} ${DOOR_TOP + 58} L${x + 21} ${DOOR_TOP + 57} Z`}
          fill="#fff"
          strokeWidth="5"
        />
        <path d={`M${x + DOOR_WIDTH - 15} ${DOOR_TOP + 88} l1 8`} strokeWidth="7" />
      </g>
    </svg>
  );
}
