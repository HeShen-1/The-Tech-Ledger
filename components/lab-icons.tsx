import type { LabId } from "@/lib/releases/schema";

/**
 * Official brand SVG icons for every tracked AI lab, served locally from
 * `public/lab-icons/<lab>.svg` (zero runtime external requests).
 *
 * Rendered as native `<img>` SVGs so multi-color brand gradients and paths
 * preserve full fidelity while CSS `filter: grayscale(...)` smoothly blends
 * them from monochrome at rail edges to vivid brand color in focus / hover.
 */
export function LabIcon({
  lab,
  className = "h-6 w-6",
}: {
  lab: LabId;
  className?: string;
}) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={`/lab-icons/${lab}.svg`}
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      loading="eager"
      decoding="async"
      className={`object-contain select-none ${className}`}
    />
  );
}
