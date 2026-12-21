import { Link } from "react-router-dom";
import BrandMark from "../ui/BrandMark";
import Eyebrow from "../ui/Eyebrow";

export default function AuthLayout({
  eyebrow,
  title,
  description,
  image,
  imageAlt,
  captionKicker,
  captionTitle,
  captionText,
  children,
  footer,
}) {
  const year = new Date().getFullYear();

  return (
    <div className="min-h-svh bg-ivory lg:grid lg:grid-cols-12 lg:gap-4 lg:p-3">
      <div className="flex min-h-svh flex-col lg:col-span-7 lg:min-h-0">
        <header className="flex items-center justify-between gap-6 px-6 py-6 sm:px-10 lg:px-10 xl:px-14">
          <Link
            to="/"
            className="flex w-fit items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terracotta"
            aria-label="SpaceCraft — home"
          >
            <BrandMark />
            <span className="font-display text-[1.35rem] font-medium tracking-[-0.03em] text-charcoal">
              SpaceCraft
            </span>
          </Link>
          <Link
            to="/"
            className="link-line font-sans text-[0.78rem] font-semibold text-taupe transition-colors duration-200 hover:text-charcoal"
          >
            Back to home
          </Link>
        </header>

        <main className="flex flex-1 items-center px-6 pb-14 pt-6 sm:px-10 lg:px-10 lg:pb-16 lg:pt-8 xl:px-14">
          <div className="w-full max-w-[27rem]">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="mt-6 font-display text-[clamp(2.85rem,5.2vw,4.2rem)] font-light leading-[0.95] tracking-[-0.04em] text-charcoal">
              {title}
            </h1>
            <p className="mt-5 max-w-md text-[0.95rem] leading-[1.8] text-taupe">{description}</p>

            <div className="mt-8">{children}</div>
            {footer}
          </div>
        </main>

        <p className="px-6 pb-6 font-sans text-[0.72rem] font-medium text-taupe/75 sm:px-10 lg:px-10 xl:px-14">
          © {year} SpaceCraft &middot; Rooms worth living in
        </p>
      </div>

      <aside className="relative hidden overflow-hidden rounded-2xl bg-charcoal lg:col-span-5 lg:block">
        <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
        <div
          className="absolute inset-0 bg-gradient-to-t from-charcoal/88 via-charcoal/25 to-charcoal/10"
          aria-hidden="true"
        />
        <div className="absolute inset-x-10 bottom-12 xl:inset-x-12 xl:bottom-14">
          <p className="inline-flex items-center gap-2 rounded-full border border-ivory/20 bg-charcoal/30 px-3 py-1 font-sans text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-ivory/85 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden="true" />
            {captionKicker}
          </p>
          <p className="mt-5 max-w-md font-display text-[clamp(2.4rem,3.4vw,3.4rem)] font-light italic leading-[1.02] tracking-[-0.035em] text-ivory">
            {captionTitle}
          </p>
          <p className="mt-5 max-w-xs text-[0.9rem] leading-relaxed text-ivory/70">{captionText}</p>
        </div>
      </aside>
    </div>
  );
}
