"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { Face } from "@/components/shell/Face";
import { Page } from "@/components/shell/Page";
import { StreetCompare } from "@/components/street/StreetCompare";
import { StreetProgress } from "@/components/street/StreetProgress";
import { STORY_PEOPLE, type StoryPerson } from "@/lib/people";

/** The end of every story: what it adds up to, then the other doors. */
export function StoryEnd({
  person,
  steps,
  title,
  children,
}: {
  person: StoryPerson;
  steps: readonly string[];
  title: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <Page>
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <StreetProgress steps={steps} current={steps.length} />
          <h1 ref={heading} tabIndex={-1} className="mt-10 outline-none">
            {title}
          </h1>
          <div className="mt-6 max-w-[34rem] space-y-4 text-[1.125rem] leading-relaxed text-text-2">{children}</div>

          <h2 className="mt-12">Knock on another door</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {STORY_PEOPLE.filter((p) => p.id !== person.id).map((p) => (
              <li key={p.id}>
                <Link href={p.href} className="group flex items-center gap-4 py-3">
                  <Face src={p.face} name={p.name} className="h-14 w-14" />
                  <span>
                    <span className="block font-bold underline-offset-4 group-hover:underline">{p.says}</span>
                    <span className="block text-[0.9375rem] leading-snug text-text-2">
                      {p.name}. {p.story}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:pt-6">
          <StreetCompare />
        </div>
      </div>
    </Page>
  );
}
