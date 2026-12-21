import Button from "../ui/Button";
import Eyebrow from "../ui/Eyebrow";
import { PlusIcon } from "../ui/Icons";
import RoomPlanArt from "./RoomPlanArt";

export default function EmptyDesigns({ onCreate }) {
  return (
    <div className="surface-card grid overflow-hidden lg:grid-cols-12">
      <div className="flex flex-col justify-center bg-cream p-7 sm:p-10 lg:col-span-7 lg:p-14">
        <Eyebrow>An empty room</Eyebrow>
        <h3 className="mt-5 max-w-xl font-display text-[clamp(2rem,3.6vw,3.15rem)] font-light leading-[1.04] tracking-[-0.03em] text-charcoal">
          Every room begins with a <span className="italic text-terracotta">name.</span>
        </h3>
        <p className="mt-5 max-w-md text-[0.95rem] leading-[1.8] text-taupe">
          You haven&rsquo;t saved a design yet. Name your first room and it will wait for you here,
          ready whenever you are.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Button onClick={onCreate} icon={<PlusIcon className="h-4 w-4" />}>
            Create New Design
          </Button>
          <span className="text-[0.82rem] text-taupe">Takes less than a minute.</span>
        </div>
      </div>

      <div className="relative min-h-[17rem] overflow-hidden border-t border-charcoal/10 bg-[#e9dfd0] lg:col-span-5 lg:min-h-[24rem] lg:border-l lg:border-t-0">
        <div className="paper-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="absolute inset-0 bg-[radial-gradient(28rem_20rem_at_60%_30%,rgba(255,253,249,0.7),transparent_75%)]" />
        <RoomPlanArt className="absolute inset-0 h-full w-full p-6 text-charcoal/75 opacity-80 sm:p-8" />
        <span className="absolute bottom-5 left-6 inline-flex items-center gap-2 rounded-full border border-charcoal/10 bg-cream/85 px-3 py-1.5 font-sans text-[0.68rem] font-semibold text-taupe backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden="true" />
          Plan study — 01
        </span>
      </div>
    </div>
  );
}
