import worksArmchair from "../../assets/images/works-armchair.jpg";
import { steps } from "../../data/siteContent";
import Eyebrow from "../ui/Eyebrow";
import Reveal from "../ui/Reveal";

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="section-anchor bg-parchment py-24 lg:py-32"
      aria-labelledby="how-title"
    >
      <div className="mx-auto max-w-[90rem] px-6 lg:px-10">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <Reveal>
              <Eyebrow>How it works</Eyebrow>
              <h2
                id="how-title"
                className="mt-6 font-display text-[clamp(2.6rem,4.8vw,4.2rem)] font-light leading-[1] tracking-[-0.04em] text-charcoal"
              >
                From first measurement to a shared vision.
              </h2>
              <p className="mt-7 max-w-md text-[0.95rem] leading-[1.8] text-taupe">
                A simple path from an empty room to a plan you can share. Here is how SpaceCraft is
                designed to fit into the way you plan a space.
              </p>
            </Reveal>

            <Reveal delay={120} className="mt-10">
              <figure>
                <div className="image-zoom relative aspect-square overflow-hidden rounded-3xl bg-sand-light lg:aspect-[4/5]">
                  <img
                    src={worksArmchair}
                    alt="Mustard-yellow armchair beside a brass floor lamp and framed print in a calm room"
                    className="h-full w-full object-cover object-center"
                    loading="lazy"
                  />
                </div>
                <figcaption className="mt-4 flex items-start justify-between gap-4 font-sans text-[0.72rem] font-medium text-taupe">
                  <span>Detail study</span>
                  <span>Colour &amp; form</span>
                </figcaption>
              </figure>
            </Reveal>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            <ol>
              {steps.map((step, index) => (
                <li key={step.number} className="border-t border-charcoal/12">
                  <Reveal delay={index * 60}>
                    <div className="grid grid-cols-[2.8rem_1fr] gap-x-4 py-8 sm:grid-cols-[5rem_1fr] sm:gap-x-6 sm:py-10">
                      <span
                        className="font-display text-[1.9rem] font-light italic leading-none text-terracotta sm:text-[2.4rem]"
                        aria-hidden="true"
                      >
                        {step.number}
                      </span>
                      <div>
                        <h3 className="font-display text-[1.7rem] font-normal leading-[1.1] tracking-[-0.025em] text-charcoal sm:text-[2rem]">
                          <span className="sr-only">Step {index + 1}: </span>
                          {step.title}
                        </h3>
                        <p className="mt-3 max-w-xl text-[0.92rem] leading-[1.8] text-taupe">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>

            <div className="border-t border-charcoal/12 pt-5">
              <p className="font-sans text-[0.74rem] font-medium text-taupe">
                The SpaceCraft journey · Available when the platform launches
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
