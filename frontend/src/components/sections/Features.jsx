import featuresInterior from "../../assets/images/features-interior.jpg";
import { features } from "../../data/siteContent";
import Eyebrow from "../ui/Eyebrow";
import Reveal from "../ui/Reveal";

export default function Features() {
  return (
    <section
      id="features"
      className="section-anchor bg-ivory py-24 lg:py-32"
      aria-labelledby="features-title"
    >
      <div className="mx-auto max-w-[90rem] px-6 lg:px-10">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          <Reveal className="lg:col-span-5">
            <figure className="lg:sticky lg:top-28">
              <div className="image-zoom relative aspect-[4/5] overflow-hidden rounded-3xl bg-sand-light">
                <img
                  src={featuresInterior}
                  alt="Considered living room with a soft grey sofa, cane sideboard, sculptural plants and warm natural textures"
                  className="h-full w-full object-cover object-center"
                  loading="lazy"
                />
              </div>
              <figcaption className="mt-4 flex items-start justify-between gap-4 font-sans text-[0.72rem] font-medium text-taupe">
                <span>Material &amp; layout study</span>
                <span className="text-right">SpaceCraft / 02</span>
              </figcaption>
            </figure>
          </Reveal>

          <div className="lg:col-span-6 lg:col-start-7">
            <Reveal>
              <Eyebrow>The platform</Eyebrow>
              <h2
                id="features-title"
                className="mt-6 font-display text-[clamp(2.6rem,5vw,4.4rem)] font-light leading-[1] tracking-[-0.04em] text-charcoal"
              >
                A calmer way
                <br />
                to plan a room.
              </h2>
              <p className="mt-7 max-w-xl text-[0.95rem] leading-[1.8] text-taupe">
                SpaceCraft brings a room’s many decisions into one place. These are the
                capabilities the platform is being built to offer — none are available just yet.
              </p>
            </Reveal>

            <div className="mt-12 lg:mt-14">
              {features.map((feature, index) => (
                <Reveal key={feature.number} delay={index * 50}>
                  <article className="grid grid-cols-[2.2rem_1fr] gap-x-4 border-t border-charcoal/12 py-7 sm:grid-cols-[3.5rem_1fr] sm:gap-x-6 sm:py-8">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-terracotta/25 bg-terracotta/[0.07] font-sans text-[0.72rem] font-semibold text-terracotta">
                      {feature.number}
                    </span>
                    <div>
                      <h3 className="font-display text-[1.65rem] font-normal leading-[1.1] tracking-[-0.025em] text-charcoal sm:text-[1.9rem]">
                        {feature.title}
                      </h3>
                      <p className="mt-2.5 max-w-xl text-[0.9rem] leading-[1.75] text-taupe">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                </Reveal>
              ))}

              <div className="border-t border-charcoal/12 pt-5">
                <p className="font-sans text-[0.74rem] font-medium text-taupe">
                  Planned capabilities · Not yet available
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
