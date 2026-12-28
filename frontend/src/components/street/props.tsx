/**
 * Things people hold or stand next to in the stories, drawn in the same line
 * style as the houses. Decorative: the text beside them carries the meaning.
 */
import type { ReactNode } from "react";

const INK = "#231E23";
const line = {
  stroke: INK,
  strokeWidth: 6,
  strokeLinejoin: "round",
  strokeLinecap: "round",
  fill: "none",
} as const;

function Drawing({ box, children, className }: { box: string; children: ReactNode; className?: string }) {
  return (
    <svg viewBox={box} className={className} aria-hidden="true">
      {children}
    </svg>
  );
}

type PropDrawing = { className?: string };

export function IdCard({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 240 170" className={className}>
      <path d="M8 12 L231 6 L234 158 L6 164 Z" {...line} fill="#fff" />
      <path d="M8 12 L231 6 L232 36 L8 42 Z" {...line} fill="var(--color-fs-teal)" />
      <path d="M26 62 L94 60 L95 142 L26 143 Z" {...line} fill="var(--color-fs-mint)" />
      <path d="M60 74 c13 0 19 9 18 20 c-1 11 -8 18 -18 18 c-11 0 -18 -8 -18 -19 c0 -11 8 -19 18 -19 Z" {...line} fill="#fff" />
      <path d="M34 142 c3 -17 12 -23 27 -23 c14 0 23 6 26 22" {...line} fill="var(--color-fs-magenta)" />
      <path d="M116 74 L205 71 M116 97 L188 95" {...line} />
      <path d="M150 128 l15 15 l36 -40" {...line} stroke="var(--color-fs-magenta)" strokeWidth="11" />
    </Drawing>
  );
}

export function ShareCertificate({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 220 260" className={className}>
      <path d="M32 26 L206 10 L213 222 L38 238 Z" {...line} fill="var(--color-fs-mint)" />
      <path d="M12 18 L190 12 L194 232 L10 236 Z" {...line} fill="#fff" />
      <path d="M50 142 L49 90 L101 52 L154 89 L153 141 Z" {...line} fill="var(--color-fs-magenta)" />
      <path d="M88 141 L89 108 L114 108 L114 141 Z" {...line} fill="#fff" />
      <path d="M38 174 L166 170 M38 200 L122 198" {...line} />
    </Drawing>
  );
}

export function Coins({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 220 180" className={className}>
      {[150, 118, 86].map((y) => (
        <path
          key={y}
          d={`M14 ${y - 20} c0 -26 104 -27 104 0 l0 24 c0 26 -104 27 -104 0 Z M14 ${y - 20} c1 25 103 25 104 0`}
          {...line}
          fill="var(--color-fs-teal)"
        />
      ))}
      <path d="M166 92 c26 0 42 18 42 42 c0 25 -17 41 -42 41 c-25 0 -41 -17 -41 -41 c0 -25 17 -42 41 -42 Z" {...line} fill="var(--color-fs-mint)" />
      <path d="M184 116 c-22 -14 -36 2 -36 18 c0 17 15 33 36 18 M138 129 l28 -1 M138 141 l26 -1" {...line} strokeWidth="5" />
    </Drawing>
  );
}

export function Keys({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 230 150" className={className}>
      <path d="M58 22 c28 -1 46 19 46 44 c0 26 -19 45 -46 45 c-27 0 -46 -20 -46 -45 c0 -25 19 -43 46 -44 Z" {...line} fill="var(--color-fs-magenta)" />
      <path d="M57 50 c10 0 17 7 17 17 c0 9 -7 16 -17 16 c-9 0 -16 -7 -16 -17 c0 -9 7 -16 16 -16 Z" {...line} fill="#fff" />
      <path d="M103 56 L220 54 L221 78 L206 79 L206 102 L186 102 L186 80 L166 81 L166 96 L148 96 L147 81 L103 82" {...line} fill="var(--color-fs-teal)" />
    </Drawing>
  );
}

export function Clipboard({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 200 250" className={className}>
      <path d="M10 28 L187 24 L191 238 L12 242 Z" {...line} fill="var(--color-fs-magenta)" />
      <path d="M28 50 L170 47 L173 220 L30 223 Z" {...line} fill="#fff" />
      <path d="M66 14 L132 12 L133 48 L66 50 Z" {...line} fill="var(--color-fs-mint)" />
      <path d="M46 88 l10 11 l18 -24 M46 136 l10 11 l18 -24 M46 184 l10 11 l18 -24" {...line} stroke="var(--color-fs-teal-dark)" strokeWidth="8" />
      <path d="M94 90 L154 88 M94 138 L146 137 M94 186 L152 185" {...line} />
    </Drawing>
  );
}

export function ForSaleSign({ className }: PropDrawing) {
  return (
    <Drawing box="0 0 190 250" className={className}>
      <path d="M96 118 L94 246" {...line} strokeWidth="11" />
      <path d="M8 18 L180 8 L184 116 L12 124 Z" {...line} fill="var(--color-fs-magenta)" />
      <path d="M62 98 L62 64 L96 38 L131 62 L131 95 Z" {...line} fill="#fff" />
      <path d="M90 96 L90 74 L104 74 L104 95" {...line} strokeWidth="5" />
    </Drawing>
  );
}
