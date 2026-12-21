import { Link } from "react-router-dom";
import BrandMark from "../components/ui/BrandMark";
import ButtonLink from "../components/ui/ButtonLink";
import Eyebrow from "../components/ui/Eyebrow";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-svh flex-col bg-ivory">
      <header className="px-6 py-6 sm:px-10 lg:px-14 xl:px-20">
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
      </header>

      <main className="flex flex-1 items-center px-6 py-16 sm:px-10 lg:px-14 xl:px-20">
        <div className="max-w-2xl">
          <Eyebrow>404 — Nothing here</Eyebrow>
          <h1 className="mt-6 font-display text-[clamp(3rem,7vw,5.6rem)] font-light leading-[0.93] tracking-[-0.045em] text-charcoal">
            This room doesn&rsquo;t <span className="italic text-terracotta">exist.</span>
          </h1>
          <p className="mt-6 max-w-md text-[0.96rem] leading-[1.8] text-taupe">
            The page you&rsquo;re looking for may have moved, or the address was mistyped.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <ButtonLink to="/" variant="dark">
              Back to home
            </ButtonLink>
            <ButtonLink to="/dashboard" variant="outline">
              Your dashboard
            </ButtonLink>
          </div>
        </div>
      </main>
    </div>
  );
}
