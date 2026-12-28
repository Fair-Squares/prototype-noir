import Image from "next/image";
import Link from "next/link";
import { STORY_PEOPLE } from "@/lib/people";
import { House } from "./House";

/** Adults stand a little lower than a door; everyone is drawn at one scale. */
const PERSON_SCALE = 0.268;
const HOUSE = { width: 260, height: 420 };

/**
 * The street: one door per person. Each house is a link into that person's
 * story, and the words under it say what brings them here.
 */
export function Street() {
  return (
    <ul className="street-arrive grid grid-cols-2 gap-y-10 lg:grid-cols-4">
      {STORY_PEOPLE.map((person, i) => (
        <li key={person.id} style={{ "--house": i } as React.CSSProperties}>
          <Link href={person.href} className="house group block">
            <span className="relative block border-b-[3px] border-text-1">
              <House id={person.id} className="block h-auto w-full" />
              <Image
                src={person.figure.src}
                alt=""
                width={person.figure.width}
                height={person.figure.height}
                sizes="(min-width: 1024px) 160px, 25vw"
                priority
                className="house-person absolute bottom-0"
                style={{
                  width: `${((person.figure.width * PERSON_SCALE) / HOUSE.width) * 100}%`,
                  right: person.figure.width < 300 ? "14%" : "4%",
                }}
              />
            </span>
            <span className="block px-1 pt-4 sm:px-3">
              <span className="block font-display text-[1.125rem] font-extrabold leading-tight text-text-1 underline decoration-fs-teal decoration-[3px] underline-offset-4 group-hover:decoration-fs-magenta sm:text-[1.375rem]">
                {person.says}
              </span>
              <span className="mt-2 block text-[0.9375rem] leading-snug text-text-2">
                <span className="font-semibold text-text-1">{person.name}.</span> {person.story}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
