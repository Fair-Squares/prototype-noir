import type { ReactNode } from "react";

/** The one content column. Pages that need a full-width band place it outside. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[1120px] px-5 py-10 sm:px-8 lg:py-14 ${className}`}>
      {children}
    </div>
  );
}

export function PageIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="max-w-[42rem]">
      <h1>{title}</h1>
      {children ? <div className="mt-5 text-[1.1875rem] leading-relaxed text-text-2">{children}</div> : null}
    </header>
  );
}
