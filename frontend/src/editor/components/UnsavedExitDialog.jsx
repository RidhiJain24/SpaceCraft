import { useRef } from "react";
import Button from "../../components/ui/Button";
import Dialog from "../../components/ui/Dialog";
import Eyebrow from "../../components/ui/Eyebrow";
import { SaveIcon } from "../../components/ui/Icons";

export default function UnsavedExitDialog({
  designName,
  saving,
  error,
  onStay,
  onLeave,
  onSaveAndExit,
}) {
  const stayRef = useRef(null);

  return (
    <Dialog
      onClose={onStay}
      disableClose={saving}
      labelledBy="unsaved-exit-title"
      initialFocusRef={stayRef}
    >
      <Eyebrow>Unsaved changes</Eyebrow>
      <h2
        id="unsaved-exit-title"
        className="mt-4 pr-10 font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
      >
        Leave before this room is <span className="italic text-terracotta">saved?</span>
      </h2>
      <p className="mt-3 max-w-sm text-[0.9rem] leading-relaxed text-taupe">
        Your latest changes to <span className="font-semibold text-charcoal">{designName}</span>{" "}
        haven&rsquo;t been saved yet. You can save them now, or leave them behind and start fresh
        from your last saved version.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
        >
          {error}
        </div>
      )}

      <div className="mt-8">
        <Button
          icon={<SaveIcon className="h-4 w-4" />}
          loading={saving}
          onClick={onSaveAndExit}
          className="w-full"
        >
          {saving ? "Saving changes…" : "Save & exit"}
        </Button>

        <div className="mt-5 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            ref={stayRef}
            type="button"
            onClick={onStay}
            disabled={saving}
            className="rounded-lg px-1 py-2 font-sans text-[0.82rem] font-semibold text-taupe transition-colors duration-200 hover:text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-50"
          >
            Stay in editor
          </button>
          <button
            type="button"
            onClick={onLeave}
            disabled={saving}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-terracotta/30 bg-cream px-4 font-sans text-[0.8rem] font-semibold text-terracotta transition-colors duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory disabled:cursor-not-allowed disabled:opacity-50"
          >
            Leave without saving
          </button>
        </div>
      </div>
    </Dialog>
  );
}
