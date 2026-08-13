import { cn } from "@/lib/utils";

export function CountryFlag({
  code,
  size = 20,
  className,
}: {
  code: string; // ISO 3166-1 alpha-2, lowercase
  size?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      width={size}
      height={Math.round((size * 3) / 4)}
      alt={code}
      loading="lazy"
      className={cn("inline-block rounded-sm object-cover", className)}
    />
  );
}
