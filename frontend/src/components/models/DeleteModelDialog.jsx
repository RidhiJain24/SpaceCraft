import { useRef, useState } from "react";
import { ApiError, modelsApi } from "../../lib/api";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import Button from "../ui/Button";

export default function DeleteModelDialog({ model, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const cancelRef = useRef(null);

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setError("");

    try {
      await modelsApi.remove(model.id);
      onDeleted(model);
    } catch (deleteError) {
      if (deleteError instanceof ApiError) {
        setError(deleteError.message);
      } else {
        setError("We couldn't delete this model just now. Please try again.");
      }
      setDeleting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={deleting}
      labelledBy="delete-model-title"
      initialFocusRef={cancelRef}
    >
      <Eyebrow>Remove model</Eyebrow>
      <h2
        id="delete-model-title"
        className="mt-4 pr-10 break-words font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
      >
        Delete <span className="italic text-terracotta">&ldquo;{model.name}&rdquo;</span>
      </h2>
      <p className="mt-3 max-w-sm text-[0.9rem] leading-relaxed text-taupe">
        This permanently removes the model from your library and deletes its stored 3D file. It
        can&rsquo;t be undone.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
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
          className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Keep model
        </button>
        <Button variant="danger" loading={deleting} onClick={handleDelete}>
          {deleting ? "Deleting\u2026" : "Delete model"}
        </Button>
      </div>
    </Dialog>
  );
}
