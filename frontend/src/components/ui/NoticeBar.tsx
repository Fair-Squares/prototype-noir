"use client";

import type { Action } from "@/hooks/useAction";

/** What just happened, at the bottom of the screen where the visitor is
 *  looking, and announced to screen readers. It stays until dismissed. */
export function NoticeBar({ action }: { action: Action }) {
  const { notice, dismiss } = action;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6"
    >
      {notice ? (
        <div className="pointer-events-auto flex max-w-[36rem] items-center gap-4 rounded-2xl bg-fs-anthracite py-2 pl-5 pr-2 text-white shadow-[0_12px_40px_rgba(35,30,35,0.28)]">
          <p className="py-1">
            {notice.tone === "danger" ? <strong>That didn&apos;t work. </strong> : null}
            {notice.text}
          </p>
          <button
            type="button"
            onClick={dismiss}
            className="min-h-11 shrink-0 rounded-full px-4 font-bold text-fs-mint hover:bg-white/10 focus-visible:outline-white"
          >
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}
