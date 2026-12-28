"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const SIZE = { width: 1200, height: 1325, sizes: "(max-width: 1024px) 100vw, 560px" };

/** How much of the changed street shows once the opening wipe has finished. */
const RESTING = 62;
const WIPE_MS = 1600;

/**
 * One neighbourhood drawn twice: today, and with community-owned homes. It
 * opens with a single wipe from one to the other, then stays draggable.
 */
export function StreetCompare() {
  const [shared, setShared] = useState(0);
  const touched = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShared(RESTING);
      return;
    }
    let frame = 0;
    const start = performance.now() + 400;
    const step = (now: number) => {
      if (touched.current) return;
      const t = Math.min(1, Math.max(0, (now - start) / WIPE_MS));
      setShared(RESTING * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  const line = 100 - shared;
  return (
    <figure>
      <div className="relative rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-teal-700">
        <Image
          {...SIZE}
          src="/brand/street/street-today.webp"
          alt="Drawing of a neighbourhood with grey and pale homes around an empty square"
          className="h-auto w-full mix-blend-multiply"
          style={{ clipPath: `inset(0 ${shared}% 0 0)` }}
        />
        <Image
          {...SIZE}
          src="/brand/street/street-shared.webp"
          alt="The same neighbourhood with some homes in magenta, new homes being built and a shared garden"
          className="absolute inset-0 h-auto w-full mix-blend-multiply"
          style={{ clipPath: `inset(0 0 0 ${line}%)` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-900"
          style={{ left: `${line}%` }}
        >
          <span className="absolute left-1/2 top-[93%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-ink-900 text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
            </svg>
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(line)}
          onChange={(event) => {
            touched.current = true;
            setShared(100 - Number(event.target.value));
          }}
          aria-label="Compare the neighbourhood today with one that has community-owned homes"
          aria-valuetext={`${Math.round(shared)}% of the drawing shows community-owned homes`}
          className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <figcaption className="mt-4 flex justify-between gap-6 text-[0.9375rem] leading-snug text-text-2">
        <span>An imagined neighbourhood today</span>
        <span className="text-right">
          The same one, with <strong className="font-semibold text-fs-magenta">community-owned homes</strong>
        </span>
      </figcaption>
    </figure>
  );
}
