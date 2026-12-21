export default function Eyebrow({ children, light = false, className = "" }) {
  return (
    <p
      className={`flex items-center gap-2.5 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.17em] sm:gap-3 ${
        light ? "text-ivory/60" : "text-taupe"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-px w-6 shrink-0 sm:w-7 ${light ? "bg-ivory/35" : "bg-terracotta/75"}`}
      />
      {children}
    </p>
  );
}
