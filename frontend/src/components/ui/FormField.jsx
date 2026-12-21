import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "./Icons";

const inputBase =
  "mt-2 h-12 w-full rounded-xl border bg-cream px-4 font-sans text-[0.95rem] text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 placeholder:text-charcoal/35 focus:outline-none focus-visible:outline-none focus:ring-4";

function FieldMessage({ id, error, hint }) {
  if (error) {
    return (
      <p id={id} className="mt-2 font-sans text-xs leading-relaxed text-terracotta">
        {error}
      </p>
    );
  }

  if (hint) {
    return (
      <p id={id} className="mt-2 font-sans text-xs leading-relaxed text-taupe/85">
        {hint}
      </p>
    );
  }

  return null;
}

function FieldLabel({ htmlFor, children }) {
  return (
    <label
      htmlFor={htmlFor}
      className="block font-sans text-[0.74rem] font-semibold tracking-[0.01em] text-charcoal/75"
    >
      {children}
    </label>
  );
}

export function TextField({
  id,
  label,
  error,
  hint,
  className = "",
  inputClassName = "",
  inputRef,
  ...inputProps
}) {
  const messageId = `${id}-message`;

  return (
    <div className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        ref={inputRef}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? messageId : undefined}
        className={`${inputBase} ${
          error
            ? "border-terracotta focus:border-terracotta focus:ring-terracotta/10"
            : "border-charcoal/12 hover:border-charcoal/25 focus:border-terracotta focus:ring-terracotta/10"
        } ${inputClassName}`}
        {...inputProps}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}

export function PasswordField({
  id,
  label,
  error,
  hint,
  className = "",
  inputClassName = "",
  ...inputProps
}) {
  const [visible, setVisible] = useState(false);
  const messageId = `${id}-message`;

  return (
    <div className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={`${inputBase} pr-[5.5rem] ${
            error
              ? "border-terracotta focus:border-terracotta focus:ring-terracotta/10"
              : "border-charcoal/12 hover:border-charcoal/25 focus:border-terracotta focus:ring-terracotta/10"
          } ${inputClassName}`}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute bottom-2 right-2 inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.68rem] font-semibold text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
        >
          {visible ? (
            <EyeOffIcon className="h-3.5 w-3.5" />
          ) : (
            <EyeIcon className="h-3.5 w-3.5" />
          )}
          <span>{visible ? "Hide" : "Show"}</span>
        </button>
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  );
}
