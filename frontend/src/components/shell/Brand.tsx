import Image from "next/image";
import Link from "next/link";

export default function Brand() {
  return (
    <Link href="/" className="flex min-h-11 shrink-0 items-center">
      <Image src="/brand/logo-charcoal.png" alt="Fair Squares demo, to the start" width={330} height={86} priority className="h-8 w-auto" />
    </Link>
  );
}
