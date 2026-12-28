/**
 * The people who play the demo. The app is explained through them instead of
 * through account numbers: each one has a face, a reason to be here, and (when
 * their part needs one) a test account to act with.
 */
import { DEMO_ACCOUNT_INDEX } from "./demoJourney";
import { COUNCIL_ACCOUNT_INDEX, MEMBER_ACCOUNT_INDEX, SELLER_ACCOUNT_INDEX } from "./stories";

export type StoryId = "saver" | "home-seeker" | "seller" | "council";

export interface Drawing {
  src: string;
  width: number;
  height: number;
}

export interface StoryPerson {
  id: StoryId;
  name: string;
  /** What brings them here, in their own words. */
  says: string;
  /** What the visitor does in their story. */
  story: string;
  href: string;
  figure: Drawing;
  face: string;
  /** Null for the home seeker: tenants have no account in this prototype. */
  accountIndex: number | null;
}

export const STORY_PEOPLE: readonly StoryPerson[] = [
  {
    id: "saver",
    name: "Sofie",
    says: "I have some savings",
    story: "Put money in, help choose a home and see rent come back.",
    href: "/demo/saver",
    figure: { src: "/brand/people/saver.webp", width: 213, height: 625 },
    face: "/brand/people/saver-face.webp",
    accountIndex: DEMO_ACCOUNT_INDEX,
  },
  {
    id: "home-seeker",
    name: "Amira",
    says: "We need a home",
    story: "See what a home with a rent promise would mean for a family.",
    href: "/demo/home-seeker",
    figure: { src: "/brand/people/family.webp", width: 510, height: 595 },
    face: "/brand/people/family-face.webp",
    accountIndex: null,
  },
  {
    id: "seller",
    name: "Henk",
    says: "I'm selling my house",
    story: "Offer a house to the fund and follow it until it is sold.",
    href: "/demo/seller",
    figure: { src: "/brand/people/seller.webp", width: 464, height: 592 },
    face: "/brand/people/seller-face.webp",
    accountIndex: SELLER_ACCOUNT_INDEX,
  },
  {
    id: "council",
    name: "Samir",
    says: "I check the homes",
    story: "Look at a house for the housing council and give your advice.",
    href: "/demo/council",
    figure: { src: "/brand/people/council.webp", width: 183, height: 569 },
    face: "/brand/people/council-face.webp",
    accountIndex: COUNCIL_ACCOUNT_INDEX,
  },
];

export function storyPerson(id: StoryId): StoryPerson {
  const person = STORY_PEOPLE.find((p) => p.id === id);
  if (!person) throw new Error(`No story for ${id}`);
  return person;
}

export interface AccountPerson {
  name: string;
  /** What this person does at the fund, for the person menu. */
  role: string;
  face: string | null;
}

/** The person behind a test account. Accounts made while exploring have no
 *  character, so they are simply numbered visitors. */
export function personForAccount(account: { index: number; isAdmin: boolean }): AccountPerson {
  switch (account.index) {
    case 0:
      return { name: "Fund office", role: "Runs the fund day to day", face: null };
    case MEMBER_ACCOUNT_INDEX:
      return { name: "Marieke", role: "Member with money in the fund", face: null };
    case COUNCIL_ACCOUNT_INDEX:
      return { name: "Samir", role: "Member of the housing council", face: storyPerson("council").face };
    case SELLER_ACCOUNT_INDEX:
      return { name: "Henk", role: "Selling a house", face: storyPerson("seller").face };
    case DEMO_ACCOUNT_INDEX:
      return { name: "Sofie", role: "New saver", face: storyPerson("saver").face };
    default:
      return { name: `Visitor ${account.index - 999}`, role: "Extra demo person", face: null };
  }
}
