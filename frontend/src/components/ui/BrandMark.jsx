export default function BrandMark({ className = "h-9 w-9", inverted = false }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[0.7rem] ${
        inverted
          ? "bg-ivory text-espresso"
          : "bg-espresso text-ivory shadow-[0_8px_18px_-10px_rgba(47,40,34,0.9)]"
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[55%] w-[55%]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 21V3h18" />
        <path d="M3 11h8v10" />
        <path d="M11 3v8h10" />
      </svg>
    </span>
  );
}
