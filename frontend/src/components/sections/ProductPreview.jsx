import BrandMark from "../ui/BrandMark";
import Eyebrow from "../ui/Eyebrow";
import Reveal from "../ui/Reveal";
import {
  CursorIcon,
  LayersIcon,
  MinusIcon,
  PlusIcon,
  RedoIcon,
  RulerIcon,
  TypeIcon,
  UndoIcon,
  WallIcon,
} from "../ui/Icons";

const tools = [
  { label: "Select", icon: CursorIcon, active: true },
  { label: "Walls", icon: WallIcon },
  { label: "Measure", icon: RulerIcon },
  { label: "Label", icon: TypeIcon },
];

const finishes = [
  { name: "Oat", color: "#d8c7b1", active: true },
  { name: "Sand", color: "#bfa98e" },
  { name: "Clay", color: "#a98468" },
  { name: "Charcoal", color: "#4a443c" },
];

const dimensions = [
  ["Width", "84 cm"],
  ["Depth", "82 cm"],
  ["Height", "74 cm"],
];

function ChairIllustration() {
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24" aria-hidden="true">
      <g transform="translate(10 14)">
        <rect x="0" y="0" width="100" height="22" rx="9" fill="#c7b299" stroke="#ac967b" />
        <rect x="0" y="15" width="16" height="70" rx="6" fill="#bfa98e" stroke="#a68f74" />
        <rect x="84" y="15" width="16" height="70" rx="6" fill="#bfa98e" stroke="#a68f74" />
        <rect x="16" y="22" width="68" height="56" rx="5" fill="#d5c3ad" stroke="#b7a186" />
        <rect x="25" y="31" width="50" height="38" rx="4" fill="#dfd0bd" />
        <path d="M28 88v8M72 88v8" stroke="#a68f74" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function RoomPlan() {
  return (
    <svg viewBox="0 0 900 600" className="h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="spacecraft-plan-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="#2b2723"
            strokeOpacity="0.055"
            strokeWidth="1"
          />
        </pattern>
      </defs>

      <rect width="900" height="600" fill="url(#spacecraft-plan-grid)" />

      {/* Dimensions */}
      <g stroke="#8a7864" strokeWidth="1" opacity="0.8">
        <line x1="120" y1="52" x2="780" y2="52" />
        <line x1="120" y1="46" x2="120" y2="58" />
        <line x1="780" y1="46" x2="780" y2="58" />
        <line x1="70" y1="90" x2="70" y2="530" />
        <line x1="64" y1="90" x2="76" y2="90" />
        <line x1="64" y1="530" x2="76" y2="530" />
      </g>
      <text
        x="450"
        y="39"
        textAnchor="middle"
        fill="#8a7864"
        fontFamily="Manrope, sans-serif"
        fontSize="10.5"
        fontWeight="600"
        letterSpacing="1.6"
      >
        5.4 m
      </text>
      <text
        transform="rotate(-90 54 310)"
        x="54"
        y="310"
        textAnchor="middle"
        fill="#8a7864"
        fontFamily="Manrope, sans-serif"
        fontSize="10.5"
        fontWeight="600"
        letterSpacing="1.6"
      >
        4.1 m
      </text>

      {/* Floor */}
      <rect x="120" y="90" width="660" height="440" fill="#efe7da" />

      {/* Rug */}
      <rect x="204" y="256" width="368" height="228" fill="#e2d5c4" stroke="#d2c1aa" strokeWidth="1" />
      <rect
        x="218"
        y="270"
        width="340"
        height="200"
        fill="none"
        stroke="#cbb9a1"
        strokeWidth="1"
        strokeDasharray="2 6"
      />

      {/* Dining table and chairs */}
      <g>
        <rect x="618" y="100" width="44" height="22" rx="8" fill="#cbb79f" stroke="#b49e84" />
        <rect x="706" y="158" width="22" height="44" rx="8" fill="#cbb79f" stroke="#b49e84" />
        <rect x="552" y="158" width="22" height="44" rx="8" fill="#cbb79f" stroke="#b49e84" />
        <circle cx="640" cy="180" r="54" fill="#d8c7b2" stroke="#b9a387" />
        <circle cx="640" cy="180" r="40" fill="none" stroke="#c6b299" />
        <circle cx="640" cy="180" r="8" fill="#b9a387" />
      </g>

      {/* Sofa */}
      <g transform="translate(215 140)">
        <rect x="0" y="0" width="280" height="88" rx="6" fill="#cbb79f" stroke="#b29c82" />
        <rect x="0" y="0" width="280" height="22" rx="4" fill="#c0ab92" />
        <rect x="0" y="0" width="18" height="88" rx="5" fill="#bea98f" stroke="#b29c82" />
        <rect x="262" y="0" width="18" height="88" rx="5" fill="#bea98f" stroke="#b29c82" />
        <rect x="18" y="22" width="78" height="58" rx="3" fill="#d6c5b1" stroke="#bfa98f" />
        <rect x="100" y="22" width="80" height="58" rx="3" fill="#d8c8b5" stroke="#bfa98f" />
        <rect x="184" y="22" width="78" height="58" rx="3" fill="#d6c5b1" stroke="#bfa98f" />
        <rect x="34" y="30" width="34" height="34" rx="2" fill="#aa8d6d" />
        <rect x="208" y="30" width="34" height="34" rx="2" fill="#9c8b76" />
        <rect x="148" y="34" width="36" height="30" rx="2" fill="#b7a186" />
      </g>

      {/* Floor lamp */}
      <g>
        <circle cx="560" cy="266" r="13" fill="#d8c7b2" stroke="#ae987e" />
        <circle cx="560" cy="266" r="4.5" fill="#b05f3c" />
      </g>

      {/* Coffee table */}
      <g>
        <ellipse cx="388" cy="336" rx="92" ry="50" fill="#c7a47c" stroke="#ab8a65" />
        <ellipse cx="388" cy="336" rx="68" ry="34" fill="none" stroke="#b6936b" strokeDasharray="2 5" />
        <rect x="358" y="328" width="36" height="9" rx="1" fill="#e9dfd1" stroke="#b9a387" strokeWidth="0.8" />
        <rect x="364" y="319" width="28" height="8" rx="1" fill="#d9c7b0" stroke="#b9a387" strokeWidth="0.8" />
        <circle cx="414" cy="332" r="7" fill="#a98468" />
      </g>

      {/* Sideboard against left wall */}
      <g>
        <rect x="146" y="296" width="36" height="148" rx="2" fill="#b38d66" stroke="#967552" />
        <line x1="150" y1="345" x2="178" y2="345" stroke="#967552" />
        <line x1="150" y1="395" x2="178" y2="395" stroke="#967552" />
        <circle cx="164" cy="273" r="11" fill="#d8c7b2" stroke="#ae987e" />
        <path d="M164 264v-8" stroke="#8a7864" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Selected armchair */}
      <g transform="translate(598 340) rotate(16)">
        <rect x="0" y="0" width="112" height="24" rx="10" fill="#c5b096" stroke="#ac967b" />
        <rect x="0" y="16" width="18" height="78" rx="7" fill="#bea88e" stroke="#a68f74" />
        <rect x="94" y="16" width="18" height="78" rx="7" fill="#bea88e" stroke="#a68f74" />
        <rect x="18" y="24" width="76" height="62" rx="6" fill="#d2c0aa" stroke="#b7a186" />
        <rect x="28" y="34" width="56" height="42" rx="4" fill="#dccdb9" />

        <rect
          x="-11"
          y="-11"
          width="134"
          height="114"
          fill="none"
          stroke="#b05f3c"
          strokeWidth="1.4"
        />
        <g fill="#f6f1e8" stroke="#b05f3c" strokeWidth="1.4">
          <rect x="-14.5" y="-14.5" width="7" height="7" />
          <rect x="119.5" y="-14.5" width="7" height="7" />
          <rect x="-14.5" y="99.5" width="7" height="7" />
          <rect x="119.5" y="99.5" width="7" height="7" />
        </g>
        <g stroke="#b05f3c" strokeWidth="1">
          <line x1="0" y1="122" x2="112" y2="122" />
          <line x1="0" y1="117" x2="0" y2="127" />
          <line x1="112" y1="117" x2="112" y2="127" />
        </g>
        <text
          x="56"
          y="138"
          textAnchor="middle"
          fill="#b05f3c"
          fontFamily="Manrope, sans-serif"
          fontSize="9"
          fontWeight="600"
          letterSpacing="1.2"
        >
          84 cm
        </text>
      </g>

      {/* Plant */}
      <g transform="translate(714 462)">
        <g fill="#7e846c">
          <ellipse cx="0" cy="-20" rx="7" ry="22" transform="rotate(0)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(45)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(90)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(135)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(180)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(225)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(270)" />
          <ellipse cx="0" cy="-20" rx="7" ry="21" transform="rotate(315)" />
        </g>
        <circle r="17" fill="#c9b7a0" stroke="#af9b83" />
        <circle r="8" fill="#8d927a" />
      </g>

      {/* Walls */}
      <g stroke="#2b2723" strokeWidth="11" strokeLinecap="square" fill="none">
        <path d="M120 90 H300" />
        <path d="M520 90 H780" />
        <path d="M120 90 V530" />
        <path d="M120 530 H370" />
        <path d="M470 530 H780" />
        <path d="M780 90 V180" />
        <path d="M780 360 V530" />
      </g>

      {/* Top window */}
      <g stroke="#8a7864" strokeWidth="1.6">
        <line x1="300" y1="84.5" x2="520" y2="84.5" />
        <line x1="300" y1="95.5" x2="520" y2="95.5" />
        <line x1="300" y1="81" x2="300" y2="99" />
        <line x1="355" y1="81" x2="355" y2="99" />
        <line x1="410" y1="81" x2="410" y2="99" />
        <line x1="465" y1="81" x2="465" y2="99" />
        <line x1="520" y1="81" x2="520" y2="99" />
      </g>

      {/* Right window */}
      <g stroke="#8a7864" strokeWidth="1.6">
        <line x1="774.5" y1="180" x2="774.5" y2="360" />
        <line x1="785.5" y1="180" x2="785.5" y2="360" />
        <line x1="771" y1="180" x2="789" y2="180" />
        <line x1="771" y1="225" x2="789" y2="225" />
        <line x1="771" y1="270" x2="789" y2="270" />
        <line x1="771" y1="315" x2="789" y2="315" />
        <line x1="771" y1="360" x2="789" y2="360" />
      </g>

      {/* Entry door */}
      <g stroke="#8a7864" fill="none">
        <line x1="370" y1="530" x2="370" y2="434" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M370 434 A96 96 0 0 1 466 530" strokeWidth="1.2" strokeDasharray="3 5" />
      </g>
    </svg>
  );
}

export default function ProductPreview() {
  return (
    <section
      id="studio"
      className="section-anchor bg-parchment py-24 lg:py-32"
      aria-labelledby="studio-title"
    >
      <div className="mx-auto max-w-[90rem] px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <Reveal className="lg:col-span-7">
            <Eyebrow>Product preview</Eyebrow>
            <h2
              id="studio-title"
              className="mt-6 max-w-2xl font-display text-[clamp(2.75rem,5.4vw,4.9rem)] font-light leading-[0.98] tracking-[-0.04em] text-charcoal"
            >
              A room, <span className="italic text-terracotta">taking shape.</span>
            </h2>
          </Reveal>
          <Reveal delay={120} className="lg:col-span-5 lg:pb-1">
            <p className="max-w-md text-[0.95rem] leading-[1.8] text-taupe lg:ml-auto">
              A first look at the SpaceCraft studio: one calm canvas for laying out walls, placing
              furniture and seeing how a room comes together. This is a concept preview — the
              studio is not available yet.
            </p>
          </Reveal>
        </div>

        <Reveal delay={120} className="mt-14 lg:mt-20">
          <figure>
            <div className="relative">
              <div
                className="absolute -left-4 -top-4 hidden h-full w-full rounded-[1.4rem] border border-charcoal/10 lg:block"
                aria-hidden="true"
              />
              <div
                className="studio-shell relative"
                role="img"
                aria-label="Concept preview of the SpaceCraft studio: a top-down 2D living and dining room plan with a sofa, dining table, coffee table and a selected armchair, surrounded by drawing tools and a furniture detail panel."
              >
                <div aria-hidden="true">
                  {/* Top bar */}
                  <div className="flex h-12 items-center justify-between gap-4 border-b border-charcoal/15 px-4 sm:px-5">
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <BrandMark className="h-6 w-6" />
                      <span className="font-display text-[0.95rem] font-medium tracking-[-0.02em] text-charcoal">
                        SpaceCraft
                      </span>
                      <span className="hidden items-center gap-3 sm:flex">
                        <span className="text-charcoal/25">/</span>
                        <span className="truncate text-[0.68rem] tracking-wide text-taupe">
                          Hillcrest Apartment
                        </span>
                      </span>
                    </div>

                    <div className="hidden items-center gap-1 rounded-full bg-linen p-1 font-sans text-[0.68rem] font-semibold md:flex">
                      <span className="rounded-full bg-espresso px-3.5 py-1.5 text-ivory">Plan</span>
                      <span className="px-3.5 py-1.5 text-taupe">Furnish</span>
                      <span className="px-3.5 py-1.5 text-taupe">Versions</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 rounded-full border border-charcoal/10 bg-cream px-3 py-1.5 font-sans text-[0.68rem] font-semibold text-taupe">
                      <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
                      <span className="hidden sm:inline">Concept preview</span>
                      <span className="sm:hidden">Preview</span>
                    </div>
                  </div>

                  {/* Work area */}
                  <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] md:grid-cols-[3.25rem_minmax(0,1fr)] lg:grid-cols-[3.25rem_minmax(0,1fr)_17rem]">
                    {/* Tool rail */}
                    <div className="flex flex-col items-center gap-1.5 border-r border-charcoal/15 bg-parchment py-4">
                      {tools.map((tool) => {
                        const ToolIcon = tool.icon;
                        return (
                          <span key={tool.label} className="tool-chip" data-active={tool.active || undefined}>
                            <ToolIcon className="h-[1.05rem] w-[1.05rem]" />
                          </span>
                        );
                      })}

                      <span className="my-2 h-px w-5 bg-charcoal/15" />

                      <span className="tool-chip">
                        <UndoIcon className="h-[1.05rem] w-[1.05rem]" />
                      </span>
                      <span className="tool-chip">
                        <RedoIcon className="h-[1.05rem] w-[1.05rem]" />
                      </span>

                      <span className="tool-chip mt-auto">
                        <LayersIcon className="h-[1.05rem] w-[1.05rem]" />
                      </span>
                    </div>

                    {/* Canvas */}
                    <div className="relative h-[25rem] overflow-hidden bg-[#f4efe6] sm:h-[31rem] lg:h-[37rem]">
                      <div className="absolute inset-0 flex items-center justify-center p-3 pb-14 pt-14 sm:p-6 sm:pb-16 sm:pt-16">
                        <RoomPlan />
                      </div>

                      <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-charcoal/10 bg-cream/95 px-3 py-1.5 font-sans text-[0.7rem] font-semibold text-charcoal shadow-[0_10px_24px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:left-5 sm:top-5">
                        <span>Living &amp; dining</span>
                        <span className="text-taupe/50">/</span>
                        <span className="font-medium text-taupe">38 m²</span>
                      </div>

                      <div className="absolute right-5 top-5 hidden rounded-full border border-charcoal/10 bg-cream/95 px-3 py-1.5 font-sans text-[0.7rem] font-semibold text-taupe backdrop-blur-sm md:block">
                        Plan 01 · 1:50
                      </div>

                      <div className="absolute bottom-4 left-4 flex items-center gap-2.5 rounded-full border border-charcoal/10 bg-cream/95 px-3.5 py-2 font-sans text-[0.7rem] font-semibold text-charcoal shadow-[0_10px_24px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:left-5">
                        <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
                        <span>
                          Lounge chair 04
                          <span className="hidden font-normal text-taupe sm:inline"> — selected</span>
                        </span>
                      </div>

                      <div className="absolute bottom-4 right-5 hidden items-center gap-3 rounded-xl border border-charcoal/10 bg-cream/95 px-3 py-2 font-sans text-[0.72rem] font-semibold text-charcoal shadow-[0_10px_24px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm sm:flex">
                        <MinusIcon className="h-3 w-3 text-taupe" />
                        <span>86%</span>
                        <PlusIcon className="h-3 w-3 text-taupe" />
                      </div>
                    </div>

                    {/* Detail panel */}
                    <aside className="hidden border-l border-charcoal/15 bg-ivory p-5 lg:flex lg:flex-col">
                      <div className="flex items-center justify-between">
                        <span className="font-sans text-[0.68rem] font-semibold text-taupe">
                          Selected piece
                        </span>
                        <span className="font-sans text-[0.68rem] tabular-nums text-taupe/70">04 / 06</span>
                      </div>

                      <div className="mt-4 flex h-32 items-center justify-center rounded-xl border border-charcoal/10 bg-parchment">
                        <ChairIllustration />
                      </div>

                      <h3 className="mt-5 font-display text-[1.65rem] leading-none tracking-[-0.025em] text-charcoal">
                        Lounge chair 04
                      </h3>
                      <p className="mt-2 font-sans text-[0.74rem] text-taupe">
                        Oat bouclé · Natural oak
                      </p>

                      <dl className="mt-5 space-y-2 border-t border-charcoal/10 pt-4 font-sans text-[0.74rem]">
                        {dimensions.map(([label, value]) => (
                          <div key={label} className="flex items-center justify-between gap-4">
                            <dt className="text-taupe">{label}</dt>
                            <dd className="font-medium text-charcoal">{value}</dd>
                          </div>
                        ))}
                      </dl>

                      <div className="mt-5 border-t border-charcoal/10 pt-4">
                        <p className="font-sans text-[0.68rem] font-semibold text-taupe">
                          Finish
                        </p>
                        <div className="mt-3 flex gap-2">
                          {finishes.map((finish) => (
                            <span
                              key={finish.name}
                              className={`h-6 w-6 rounded-full border border-charcoal/15 ${
                                finish.active ? "outline outline-1 outline-offset-2 outline-espresso" : ""
                              }`}
                              style={{ backgroundColor: finish.color }}
                            />
                          ))}
                        </div>
                        <p className="mt-2.5 font-sans text-[0.72rem] text-taupe">Oat</p>
                      </div>

                      <div className="mt-auto flex items-center gap-2 border-t border-charcoal/10 pt-4 font-sans text-[0.68rem] font-semibold text-taupe">
                        <span className="h-1.5 w-1.5 rounded-full bg-terracotta" />
                        Concept preview
                      </div>
                    </aside>
                  </div>
                </div>
              </div>
            </div>

            <figcaption className="mt-5 flex flex-col gap-2 font-sans text-[0.76rem] font-medium text-taupe sm:flex-row sm:items-center sm:justify-between">
              <span className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden="true" />
                Concept preview · Editor not yet available
              </span>
              <span>Plan 01 / Living &amp; dining</span>
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}
