import Image from "next/image";
import Link from "next/link";

const LINK = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";

export function Footer() {
  return (
    <footer className="bg-fs-anthracite text-white">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-5 py-12 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[34rem]">
          <Image src="/brand/logo-light.png" alt="Fair Squares" width={330} height={86} className="h-9 w-auto" />
          <p className="mt-5 text-fs-mint">
            This is a prototype with example homes and made-up money. Nothing here is an offer, and
            you cannot lose or earn anything.
          </p>
        </div>
        <nav aria-label="More about Fair Squares" className="flex flex-wrap gap-x-6">
          <a href="https://fair-squares.nl" className={LINK}>
            fair-squares.nl
          </a>
          <a href="https://fair-squares.nl/find-us" className={LINK}>
            Contact us
          </a>
          <Link href="/reference" className={LINK}>
            For the technically curious
          </Link>
          <a href="https://github.com/Fair-Squares/prototype-noir" className={LINK}>
            Source code
          </a>
        </nav>
      </div>
    </footer>
  );
}
