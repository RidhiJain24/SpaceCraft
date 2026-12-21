import BrandMark from "../ui/BrandMark";

export default function PageLoader({ label = "Opening your studio…" }) {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-6 bg-ivory px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <BrandMark />
        <span className="font-display text-[1.35rem] font-medium tracking-[-0.03em] text-charcoal">
          SpaceCraft
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span
          className="h-3.5 w-3.5 animate-spin border border-taupe border-t-transparent"
          aria-hidden="true"
        />
        <span className="font-sans text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-taupe">
          {label}
        </span>
      </div>
    </div>
  );
}
