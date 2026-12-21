import heroInterior from "../../assets/images/hero-interior.jpg";
import ButtonLink from "../ui/ButtonLink";
import Eyebrow from "../ui/Eyebrow";
import { ArrowRight } from "../ui/Icons";

const palette = ["#e6dac9", "#cdb9a0", "#b05f3c", "#8a7c6b", "#2b2723"];

export default function Hero() {
  return (
    <section
      className="relative overflow-hidden border-b border-charcoal/10 bg-ivory"
      aria-labelledby="hero-title"
    >
      <div className="mx-auto grid max-w-[90rem] grid-cols-1 gap-14 px-6 pb-24 pt-12 sm:px-8 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-12 lg:items-center lg:gap-8 lg:px-10 lg:pb-28 lg:pt-16">
        <div className="lg:col-span-6 xl:pr-6">
          <div className="hero-rise" style={{ animationDelay: "60ms" }}>
            <Eyebrow>Virtual interior design &amp; collaboration</Eyebrow>
          </div>

          <h1
            id="hero-title"
            className="hero-rise mt-7 font-display text-[clamp(3.6rem,8vw,7.1rem)] font-light leading-[0.9] tracking-[-0.045em] text-charcoal"
            style={{ animationDelay: "150ms" }}
          >
            The room,
            <br />
            <span className="italic text-terracotta">before</span> it’s real.
          </h1>

          <p
            className="hero-rise mt-8 max-w-[34rem] text-[0.98rem] leading-[1.8] text-taupe sm:text-[1.05rem]"
            style={{ animationDelay: "240ms" }}
          >
            Plan a room, furnish it with pieces you love and shape the details together — all in
            one considered virtual studio. SpaceCraft brings the whole room into view, long before
            anything arrives.
          </p>

          <div
            className="hero-rise mt-10 flex flex-wrap items-center gap-x-8 gap-y-5"
            style={{ animationDelay: "330ms" }}
          >
            <ButtonLink to="/register">Get Started</ButtonLink>
            <a
              href="#how-it-works"
              className="link-line group inline-flex items-center gap-2.5 rounded-lg font-sans text-[0.84rem] font-semibold text-charcoal"
            >
              See how it works
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </a>
          </div>

          <p
            className="hero-rise mt-10 inline-flex items-center gap-2.5 font-sans text-[0.78rem] font-medium text-taupe"
            style={{ animationDelay: "420ms" }}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
            SpaceCraft accounts are now open
          </p>
        </div>

        <div
          className="hero-rise relative lg:col-span-6 lg:pl-4 xl:pl-12"
          style={{ animationDelay: "220ms" }}
        >
          <figure className="image-zoom relative aspect-[4/5] max-h-[43rem] w-full overflow-hidden rounded-3xl bg-sand-light lg:ml-auto">
            <img
              src={heroInterior}
              alt="Warm living room with a terracotta armchair, plaster walls, greenery and soft natural light"
              className="h-full w-full object-cover object-[50%_62%]"
              fetchPriority="high"
            />
            <div
              className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-charcoal/80 via-charcoal/35 to-transparent"
              aria-hidden="true"
            />
            <figcaption className="absolute bottom-6 right-6 text-right text-ivory drop-shadow-[0_1px_6px_rgba(20,16,12,0.45)] sm:bottom-8 sm:right-8">
              <span className="block font-sans text-[0.72rem] font-semibold text-ivory/90">
                Interior study 01
              </span>
              <span className="mt-1 block font-display text-xl italic sm:text-2xl">
                Warm neutrals
              </span>
            </figcaption>
          </figure>

          <div
            className="absolute -bottom-7 left-6 hidden w-56 rounded-2xl border border-charcoal/10 bg-ivory/95 p-5 shadow-[0_20px_45px_-28px_rgba(36,33,29,0.55)] backdrop-blur-sm sm:block lg:left-0 xl:-left-6"
            aria-hidden="true"
          >
            <p className="font-sans text-[0.7rem] font-medium text-taupe">
              The palette
            </p>
            <div className="mt-3 flex h-6 overflow-hidden rounded-full">
              {palette.map((color) => (
                <span key={color} className="flex-1" style={{ backgroundColor: color }} />
              ))}
            </div>
            <p className="mt-3 font-display text-base italic text-charcoal">Oak, linen, clay</p>
          </div>
        </div>
      </div>
    </section>
  );
}
