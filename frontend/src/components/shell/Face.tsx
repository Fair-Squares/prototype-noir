import Image from "next/image";

/** A person's portrait, or their initial when they have no drawing. */
export function Face({ src, name, className = "h-9 w-9" }: { src: string | null; name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-text-1 bg-fs-mint ${className}`}
    >
      {src ? (
        <Image src={src} alt="" width={96} height={96} className="h-[92%] w-[92%] object-contain" />
      ) : (
        <span className="text-[0.9375rem] font-bold text-text-1">{name.charAt(0)}</span>
      )}
    </span>
  );
}
