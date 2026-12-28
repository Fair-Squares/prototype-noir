"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isActive } from "@/lib/nav";
import { STORY_PEOPLE } from "@/lib/people";
import Brand from "./Brand";
import { Face } from "./Face";
import PersonMenu from "./PersonMenu";

/** Four places and the person you are playing. On a phone the places move to
 *  the bar at the bottom of the screen. */
export default function TopBar() {
  const pathname = usePathname() ?? "/";
  // The home seeker has no account, so there is nobody to switch from.
  const withoutAccount = STORY_PEOPLE.find((p) => p.accountIndex === null && p.href === pathname);
  return (
    <header
      className="sticky top-0 z-30 border-b border-border bg-bg"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-4 px-5 sm:px-8">
        <Brand />
        <nav aria-label="Main" className="ml-4 hidden items-center lg:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item, pathname) ? "page" : undefined}
              className="nav-link"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          {withoutAccount ? (
            <p className="flex items-center gap-2.5 pr-3 font-semibold">
              <Face src={withoutAccount.face} name={withoutAccount.name} />
              <span className="sr-only">You are </span>
              {withoutAccount.name}
            </p>
          ) : (
            <PersonMenu />
          )}
        </div>
      </div>
    </header>
  );
}
