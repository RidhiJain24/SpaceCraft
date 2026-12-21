import { buttonClassName } from "./buttonStyles";

export default function Button({
  children,
  variant = "dark",
  compact = false,
  className = "",
  icon = null,
  loading = false,
  disabled = false,
  type = "button",
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={buttonClassName({ variant, compact, className })}
      {...rest}
    >
      {loading ? (
        <span
          className="h-3.5 w-3.5 shrink-0 animate-spin border border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  );
}
