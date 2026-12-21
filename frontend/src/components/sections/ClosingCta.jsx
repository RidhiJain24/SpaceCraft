import closingInterior from "../../assets/images/closing-interior.jpg";
import ButtonLink from "../ui/ButtonLink";
import Eyebrow from "../ui/Eyebrow";
import Reveal from "../ui/Reveal";
import { ArrowRight } from "../ui/Icons";

export default function ClosingCta() {
  return (
    <section
      id="coming-soon"
      className="section-anchor bg-charcoal text-ivory"
      aria-labelledby="cta-title"
    >
      <div className="grid lg:grid-cols-12">
        <div className="flex flex-col justify-center px-6 py-20 sm:px-10 lg:col-span-7 lg:px-16 lg:py-28 xl:px-24">
          <Reveal>
            <Eyebrow light>Your studio</Eyebrow>
            <h2
              id="cta-title"
              className="mt-7 font-display text-[clamp(3rem,6.2vw,5.8rem)] font-light leading-[0.94] tracking-[-0.045em] text-ivory"
            >
              Your next room
              <span className="block italic text-sand">starts here.</span>
            </h2>
            <p className="mt-7 max-w-lg text-[0.95rem] leading-[1.8] text-ivory/60">
              Create your account to name your first design and keep every room idea in one
              considered place. The room editor is coming soon.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-5">
              <ButtonLink to="/register" variant="light">
                Create your account
              </ButtonLink>
              <a
                href="#studio"
                className="link-line-light group inline-flex items-center gap-2.5 font-sans text-[0.84rem] font-semibold text-ivory/80 transition-colors duration-200 hover:text-ivory"
              >
                Explore the studio
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </div>
          </Reveal>
        </div>

        <div className="relative min-h-[22rem] sm:min-h-[28rem] lg:col-span-5 lg:min-h-[42rem]">
          <img
            src={closingInterior}
            alt="Sunlit neutral living room with a caramel leather sofa, pale armchairs and a round oak coffee table"
            className="absolute inset-0 h-full w-full object-cover object-center"
            loading="lazy"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-charcoal/60 to-transparent"
            aria-hidden="true"
          />
          <p className="absolute inset-x-6 bottom-6 flex justify-between gap-4 rounded-full border border-ivory/15 bg-charcoal/35 px-4 py-2 font-sans text-[0.72rem] font-medium text-ivory/85 backdrop-blur-sm">
            <span>Interior study 02</span>
            <span>Light &amp; texture</span>
          </p>
        </div>
      </div>
    </section>
  );
}
