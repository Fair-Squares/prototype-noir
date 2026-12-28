/** The whole app in four places. The same list feeds the top bar and the bar at
 *  the bottom of a phone. /dex and /reference still answer on their own
 *  address, on purpose without a link here. */
export interface NavItem {
  label: string;
  href: string;
  /** Extra paths that belong to this item. */
  also: readonly string[];
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Stories", href: "/", also: ["/demo"] },
  { label: "Homes", href: "/fund", also: ["/governance"] },
  { label: "My share", href: "/portfolio", also: ["/kyc"] },
  { label: "How it works", href: "/learn", also: [] },
];

function owns(path: string, pathname: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function isActive(item: NavItem, pathname: string): boolean {
  return [item.href, ...item.also].some((path) => owns(path, pathname));
}
