/**
 * Everyday translations: what an amount or a promise means outside a
 * spreadsheet. They are rough by nature, so copy introduces them with
 * "about" or "roughly" and never uses them to promise anything.
 */

/** What a sum of money buys in an ordinary week. */
const EVERYDAY_PRICES: ReadonlyArray<{ upTo: number; buys: string }> = [
  { upTo: 0.99, buys: "less than an apple" },
  { upTo: 1.99, buys: "a bread roll" },
  { upTo: 5.99, buys: "a cup of coffee" },
  { upTo: 14.99, buys: "a coffee and a sandwich" },
  { upTo: 39.99, buys: "a takeaway dinner" },
  { upTo: 119.99, buys: "a week of groceries" },
  { upTo: 399.99, buys: "a train season ticket" },
  { upTo: 999.99, buys: "a new washing machine" },
];

export function whatItBuys(euros: number): string {
  if (!Number.isFinite(euros) || euros < 0) throw new Error(`Not an amount: ${euros}`);
  const match = EVERYDAY_PRICES.find((p) => euros <= p.upTo);
  return match ? match.buys : "a month's rent";
}

/** What a saver's contribution pays for in a house. */
export function partOfAHouse(euros: number): string {
  if (!Number.isFinite(euros) || euros <= 0) throw new Error(`Not a contribution: ${euros}`);
  if (euros < 250) return "a door handle and a lick of paint";
  if (euros < 750) return "a washbasin";
  if (euros < 3_000) return "a front door";
  if (euros < 10_000) return "a simple kitchen";
  if (euros < 50_000) return "a new roof";
  return "a good part of a whole house";
}

/** A number of years as something a family can picture. */
export function yearsInLife(years: number): string {
  if (!Number.isFinite(years) || years <= 0) throw new Error(`Not a period: ${years}`);
  if (years >= 18) return "long enough for a child born today to grow up there";
  if (years >= 12) return "long enough to see a child through school";
  if (years >= 6) return "long enough to see a child through primary school";
  return years === 1 ? "one year" : `${years} years`;
}

/** "one", "two" … for counts that read better as words. */
const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

export function countInWords(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/** "One home", "Three homes", "14 homes". */
export function countOf(n: number, singular: string, plural = `${singular}s`): string {
  return `${countInWords(n)} ${n === 1 ? singular : plural}`;
}

export function sentenceStart(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ── Rent and working days ─────────────────────────────────────────────────────

export const DAYS_IN_MONTH = 30;

/** Eurostat calls a household overburdened when housing takes more than 40% of
 *  its disposable income: more than 12 of the month's 30 days. */
export const OVERBURDEN_DAYS = 12;
export const OVERBURDEN_SOURCE =
  "https://ec.europa.eu/eurostat/statistics-explained/index.php?title=Glossary:Housing_cost_overburden_rate";

export function isOverburdened(days: number): boolean {
  return days > OVERBURDEN_DAYS;
}
