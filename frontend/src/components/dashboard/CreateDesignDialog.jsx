import { useRef, useState } from "react";
import { designsApi, ApiError } from "../../lib/api";
import { normalizedName, validateDesignName } from "../../lib/validation";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import Button from "../ui/Button";
import { TextField } from "../ui/FormField";

export default function CreateDesignDialog({ onClose, onCreated }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateDesignName(name);
    if (validationError) {
      setError(validationError);
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError("");
    setFormError("");

    try {
      const data = await designsApi.create({ name: normalizedName(name) });
      onCreated(data.design);
    } catch (submitError) {
      if (submitError instanceof ApiError) {
        if (submitError.errors?.name) setError(submitError.errors.name);
        setFormError(submitError.message);
      } else {
        setFormError("We couldn't create your design just now. Please try again.");
      }
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={submitting}
      labelledBy="create-design-title"
      initialFocusRef={inputRef}
      dialogClassName="w-[calc(100%-2rem)] max-w-lg"
    >
      <Eyebrow>New design</Eyebrow>
      <h2
        id="create-design-title"
        className="mt-4 pr-10 font-display text-[2.35rem] font-light leading-[1.02] tracking-[-0.035em] text-charcoal"
      >
        Give your room a <span className="italic text-terracotta">name.</span>
      </h2>
      <p className="mt-3 max-w-sm text-[0.92rem] leading-[1.75] text-taupe">
        You can refine the details later. For now, a name is all your first plan needs.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-7">
        {formError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-sm leading-relaxed text-charcoal"
          >
            {formError}
          </div>
        )}

        <TextField
          id="design-name"
          name="designName"
          label="Design name"
          type="text"
          placeholder="e.g. Sunlit living room"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
            if (formError) setFormError("");
          }}
          error={error}
          hint={!error ? "Up to 80 characters." : undefined}
          maxLength={80}
          autoComplete="off"
          inputRef={inputRef}
          required
        />

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 font-sans text-[0.82rem] font-semibold text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <Button type="submit" loading={submitting} compact>
            {submitting ? "Creating design…" : "Create design"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
