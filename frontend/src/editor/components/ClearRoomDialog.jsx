import { useRef } from "react";
import Button from "../../components/ui/Button";
import Dialog from "../../components/ui/Dialog";
import Eyebrow from "../../components/ui/Eyebrow";

export default function ClearRoomDialog({ room, count, onCancel, onConfirm }) {
  const cancelRef = useRef(null);

  return (
    <Dialog onClose={onCancel} labelledBy="clear-room-title" initialFocusRef={cancelRef}>
      <Eyebrow>Clear room</Eyebrow>
      <h2
        id="clear-room-title"
        className="mt-4 pr-10 font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
      >
        Remove every <span className="italic text-terracotta">piece?</span>
      </h2>
      <p className="mt-3 max-w-sm text-[0.9rem] leading-relaxed text-taupe">
        {count === 1
          ? `This clears the only piece in ${room.name} and leaves the floor plan empty.`
          : `This clears all ${count} pieces from ${room.name} and leaves the floor plan empty.`}{" "}
        If you change your mind, Undo brings everything straight back.
      </p>

      <div className="mt-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-end">
        <button
          ref={cancelRef}
          type="button"
          onClick={onCancel}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
        >
          Keep furniture
        </button>
        <Button variant="danger" onClick={onConfirm}>
          Clear room
        </Button>
      </div>
    </Dialog>
  );
}
