import { useRef, useState } from "react";
import { ApiError, modelsApi } from "../../lib/api";
import {
  normalizedModelName,
  validateModelName,
} from "../../lib/modelValidation";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import Button from "../ui/Button";
import { TextField } from "../ui/FormField";

export default function RenameModelDialog({ model, onClose, onRenamed }) {
  const [name, setName] = useState(model.name);
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateModelName(name);
    if (validationError) {
      setFieldError(validationError);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setFieldError("");
    setFormError("");

    try {
      const data = await modelsApi.rename(model.id, normalizedModelName(name));
      onRenamed(data.model);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors?.name) setFieldError(error.errors.name);
        else setFormError(error.message);
      } else {
        setFormError("We couldn't rename this model just now. Please try again.");
      }
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={submitting}
      labelledBy="rename-model-title"
      initialFocusRef={inputRef}
    >
      <form onSubmit={handleSubmit} noValidate>
        <Eyebrow>Edit model details</Eyebrow>
        <h2
          id="rename-model-title"
          className="mt-4 pr-10 break-words font-display text-[2.15rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
        >
          Rename <span className="italic text-terracotta">this piece.</span>
        </h2>
        <p className="mt-3 max-w-sm text-[0.9rem] leading-relaxed text-taupe">
          Give this model a name you&rsquo;ll recognise in your library. The uploaded file stays
          exactly as it is.
        </p>

        <TextField
          id="rename-model-name"
          label="Model name"
          inputRef={inputRef}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (fieldError) setFieldError("");
            if (formError) setFormError("");
          }}
          error={fieldError}
          hint={`Originally uploaded as ${model.originalFilename}`}
          maxLength={80}
          autoComplete="off"
          disabled={submitting}
          className="mt-6"
        />

        {formError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
          >
            {formError}
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Keep name
          </button>
          <Button type="submit" loading={submitting}>
            {submitting ? "Saving\u2026" : "Save name"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
