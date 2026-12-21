import { Link } from "react-router-dom";
import { formatDate } from "../../lib/format";
import { formatRoomSize } from "../../editor/editorUtils";
import { ArrowUpRight, SofaIcon, TrashIcon } from "../ui/Icons";
import RoomPlanArt from "./RoomPlanArt";

export default function DesignCard({ design, index, onDelete }) {
  const previewLabel = `Design ${String(index + 1).padStart(2, "0")}`;
  const room = design.room ?? null;
  const furnitureCount = Array.isArray(design.furniture) ? design.furniture.length : 0;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-charcoal/10 bg-cream shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-charcoal/20 hover:shadow-lift">
      <Link
        to={`/designs/${design.id}`}
        aria-label={`Open ${design.name}`}
        className="relative block aspect-[4/3] overflow-hidden border-b border-charcoal/10 bg-[#e9dfd0]"
      >
        <div className="absolute inset-0 bg-[radial-gradient(38rem_24rem_at_50%_0%,rgba(255,253,249,0.65),transparent_72%)]" />
        <div className="paper-grid absolute inset-0 opacity-55" aria-hidden="true" />
        <RoomPlanArt
          className="absolute inset-0 h-full w-full p-4 text-charcoal/80 transition-transform duration-500 ease-out group-hover:scale-[1.025] sm:p-5"
          room={room}
          furniture={design.furniture}
        />
        <span className="absolute left-4 top-4 rounded-full border border-charcoal/10 bg-cream/90 px-2.5 py-1 font-sans text-[0.66rem] font-semibold tracking-[0.01em] text-taupe backdrop-blur-sm">
          {previewLabel}
        </span>
        <span className="absolute right-4 top-4 rounded-full bg-espresso/90 px-2.5 py-1 font-sans text-[0.68rem] font-semibold text-ivory backdrop-blur-sm">
          {room ? formatRoomSize(room) : "No preview yet"}
        </span>
        <span className="pointer-events-none absolute bottom-4 right-4 inline-flex translate-y-1 items-center gap-1.5 rounded-full bg-cream/95 px-3 py-1.5 font-sans text-[0.7rem] font-semibold text-charcoal opacity-0 shadow-soft transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          Open room
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="min-w-0">
          <h3 className="break-words font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.02em] text-charcoal">
            {design.name}
          </h3>
          {room ? (
            <p className="mt-2 break-words font-sans text-[0.86rem] leading-snug text-taupe">
              {room.name}
            </p>
          ) : (
            <p className="mt-2 font-sans text-[0.86rem] text-taupe">Room details not set yet</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-sans text-[0.78rem] text-taupe">
          <span className="inline-flex items-center gap-1.5">
            <SofaIcon className="h-3.5 w-3.5 text-terracotta" />
            {furnitureCount} {furnitureCount === 1 ? "piece" : "pieces"}
          </span>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-charcoal/20" />
          <span>Updated {formatDate(design.updatedAt)}</span>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-charcoal/10 pt-4">
            <Link
              to={`/designs/${design.id}`}
              className="group/open inline-flex items-center gap-1.5 rounded-lg px-1 py-1 font-sans text-[0.82rem] font-semibold text-charcoal transition-colors duration-200 hover:text-terracotta"
            >
              Open design
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover/open:-translate-y-0.5 group-hover/open:translate-x-0.5" />
            </Link>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${design.name}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.78rem] font-medium text-taupe transition-colors duration-200 hover:bg-terracotta/10 hover:text-terracotta"
            >
              <TrashIcon className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
