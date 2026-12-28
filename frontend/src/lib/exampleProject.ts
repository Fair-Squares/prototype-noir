/**
 * Background for the example project of the demo, Maashaven Wonen: things a
 * reader wants to know about a home that the network does not record. It is
 * illustrative, not a real partner's finances, and pages that show it say so.
 */
export interface Payer {
  who: string;
  /** Part of the whole budget, only used to draw a bar. */
  parts: number;
  why: string;
}

export interface ExampleProject {
  title: string;
  forWhom: string;
  payers: readonly Payer[];
  stillToCome: string;
}

const MAASHAVEN: ExampleProject = {
  title: "Maashaven Wonen — Rotterdam",
  forWhom:
    "Twenty homes for people who keep the city running, such as nurses, teachers and bus drivers. They earn too much for social housing and too little for the open market.",
  payers: [
    { who: "The bank", parts: 63, why: "lends most of the money and is paid back first" },
    { who: "The city", parts: 13, why: "helps, because it wants homes people can afford" },
    { who: "The future residents", parts: 10, why: "put in a little of their own" },
    { who: "The fund", parts: 14, why: "fills the gap that's left, with money from its members" },
  ],
  stillToCome: "The permit comes first, then the building work. People would move in after that.",
};

/** The background for a home, or null when there is none. Never invented. */
export function exampleProjectFor(proposal: { title: string }): ExampleProject | null {
  return proposal.title === MAASHAVEN.title ? MAASHAVEN : null;
}
