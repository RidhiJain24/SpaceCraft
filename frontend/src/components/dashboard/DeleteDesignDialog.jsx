import { useRef, useState } from "react";
import { ApiError, designsApi } from "../../lib/api";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import Button from "../ui/Button";

export default function DeleteDesignDialog({ design, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const cancelRef = useRef(null);

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setError("");

    try {
      await designsApi.remove(design.id);
      onDeleted(design);
    } catch (deleteError) {
      if (deleteError instanceof ApiError) {
        setError(deleteError.message);
      } else {
        setError("We couldn't delete this design just now. Please try again.");
      }
      setDeleting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={deleting}
      labelledBy="delete-design-title"
      initialFocusRef={cancelRef}
    >
      <Eyebrow>Remove design</Eyebrow>
      <h2
        id="delete-design-title"
        className="mt-4 pr-10 break-words font-display text-[2.35rem] font-light leading-[1.02] tracking-[-0.035em] text-charcoal"
      >
        Delete <span className="italic text-terracotta">“{design.name}”?</span>
      </h2>
      <p className="mt-3 max-w-sm text-[0.92rem] leading-[1.75] text-taupe">
        This removes the design from your studio. It can&rsquo;t be undone.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-sm leading-relaxed text-charcoal"
        >
          {error}
        </div>
      )}

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <button
          ref={cancelRef}
          type="button"
          onClick={onClose}
          disabled={deleting}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-colors duration-200 hover:border-charcoal/35 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Keep design
        </button>
        <Button variant="danger" loading={deleting} onClick={handleDelete} compact>
          {deleting ? "Deleting…" : "Delete design"}
        </Button>
      </div>
    </Dialog>
  );
}
