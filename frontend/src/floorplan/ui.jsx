import { useEffect, useRef, useState } from "react";

export const FP_BTN =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-espresso bg-espresso px-3.5 font-sans text-[0.76rem] font-semibold tracking-[0.01em] text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0";

export const FP_BTN_OUTLINE =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-charcoal/15 bg-cream px-3.5 font-sans text-[0.76rem] font-semibold tracking-[0.01em] text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.04)] transition-all duration-200 hover:border-charcoal/35 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0";

export const FP_BTN_QUIET =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-transparent px-2.5 font-sans text-[0.74rem] font-semibold text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40";

export const FP_BTN_DANGER =
  "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-terracotta/25 bg-cream px-2.5 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-40";

export const FP_INPUT =
  "h-9 w-full rounded-lg border border-charcoal/14 bg-cream px-3 font-sans text-[0.82rem] text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 placeholder:text-charcoal/32 hover:border-charcoal/25 focus:border-terracotta focus:outline-none focus-visible:outline-none focus:ring-4 focus:ring-terracotta/10 disabled:cursor-not-allowed disabled:opacity-55";

export const FP_SELECT = `${FP_INPUT} appearance-none pr-8`;

export const FP_LABEL =
  "block font-sans text-[0.72rem] font-semibold tracking-[0.01em] text-charcoal/65";

export function PanelHeading({ eyebrow, title, action = null }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <p className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
            {eyebrow}
          </p>
        )}
        <h3 className="mt-1 font-display text-[1.3rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
          {title}
        </h3>
      </div>
      {action}
    </div>
  );
}

export function SubHeading({ children, right = null }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-charcoal/10 pb-2">
      <h4 className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-taupe">
        {children}
      </h4>
      {right}
    </div>
  );
}

export function InlineNote({ children, tone = "info", testId }) {
  const toneClass =
    tone === "error"
      ? "border-terracotta/45 bg-terracotta/[0.07] text-charcoal"
      : tone === "warning"
        ? "border-brass/55 bg-brass/[0.1] text-charcoal"
        : tone === "success"
          ? "border-olive/45 bg-olive/[0.1] text-charcoal"
          : "border-charcoal/15 bg-linen/80 text-taupe";
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      data-testid={testId}
      className={`rounded-r-xl border-l-2 px-3.5 py-2.5 text-[0.78rem] leading-relaxed ${toneClass}`}
    >
      {children}
    </p>
  );
}

// Numeric input that keeps an editable local draft while focused and commits
// a finite number on blur / Enter. Invalid text reverts to the last good value.
export function NumberField({
  id,
  label,
  value,
  onCommit,
  min,
  max,
  step = "any",
  suffix = null,
  disabled = false,
  className = "",
  testId,
  ariaLabel,
}) {
  const format = (next) =>
    typeof next === "number" && Number.isFinite(next) ? String(Math.round(next * 1000) / 1000) : "";
  const [draft, setDraft] = useState(() => format(value));
  const draftRef = useRef(format(value));
  const focusedRef = useRef(false);
  const cancelRef = useRef(false);
  const replaceDraft = (next) => {
    draftRef.current = next;
    setDraft(next);
  };

  useEffect(() => {
    if (!focusedRef.current) replaceDraft(format(value));
  }, [value]);

  const commit = () => {
    const raw = draftRef.current ?? "";
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) {
      replaceDraft(format(value));
      return;
    }
    let next = parsed;
    if (Number.isFinite(min)) next = Math.max(min, next);
    if (Number.isFinite(max)) next = Math.min(max, next);
    replaceDraft(format(next));
    if (next !== value) {
      const accepted = onCommit?.(next);
      if (accepted === false) replaceDraft(format(value));
    }
  };

  return (
    <label className={`block min-w-0 ${className}`} htmlFor={id}>
      {label && <span className={FP_LABEL}>{label}</span>}
      <span className="relative mt-1.5 block">
        <input
          id={id}
          data-testid={testId}
          aria-label={ariaLabel ?? label}
          type="number"
          inputMode="decimal"
          className={`editor-number ${FP_INPUT} ${suffix ? "pr-9" : ""}`}
          value={draft}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onFocus={() => {
            focusedRef.current = true;
            cancelRef.current = false;
          }}
          onChange={(event) => {
            cancelRef.current = false;
            replaceDraft(event.target.value);
          }}
          onBlur={() => {
            focusedRef.current = false;
            if (cancelRef.current) {
              cancelRef.current = false;
              replaceDraft(format(value));
              return;
            }
            commit();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              event.preventDefault();
              cancelRef.current = true;
              replaceDraft(format(value));
              event.currentTarget.blur();
            }
          }}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-sans text-[0.68rem] font-semibold text-taupe">
            {suffix}
          </span>
        )}
      </span>
    </label>
  );
}

// Text input that commits on blur / Enter (used for names and labels so a
// half-typed value never invalidates the plan).
export function CommitInput({
  id,
  label,
  value,
  onCommit,
  maxLength = 80,
  placeholder,
  disabled = false,
  className = "",
  inputClassName = "",
  testId,
  ariaLabel,
}) {
  const [draft, setDraft] = useState(() => value ?? "");
  const draftRef = useRef(value ?? "");
  const focusedRef = useRef(false);
  const cancelRef = useRef(false);
  const replaceDraft = (next) => {
    draftRef.current = next;
    setDraft(next);
  };

  useEffect(() => {
    if (!focusedRef.current) replaceDraft(value ?? "");
  }, [value]);

  const commit = () => {
    const next = (draftRef.current ?? "").trim();
    if (!next) {
      replaceDraft(value ?? "");
      return;
    }
    if (next !== value) {
      const accepted = onCommit?.(next);
      if (accepted === false) replaceDraft(value ?? "");
    }
  };

  return (
    <label className={`block min-w-0 ${className}`} htmlFor={id}>
      {label && <span className={FP_LABEL}>{label}</span>}
      <input
        id={id}
        data-testid={testId}
        aria-label={ariaLabel ?? label}
        type="text"
        value={draft}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        className={`${FP_INPUT} mt-1.5 ${inputClassName}`}
        onFocus={() => {
          focusedRef.current = true;
          cancelRef.current = false;
        }}
        onChange={(event) => {
          cancelRef.current = false;
          replaceDraft(event.target.value);
        }}
        onBlur={() => {
          focusedRef.current = false;
          if (cancelRef.current) {
            cancelRef.current = false;
            replaceDraft(value ?? "");
            return;
          }
          commit();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            cancelRef.current = true;
            replaceDraft(value ?? "");
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}
