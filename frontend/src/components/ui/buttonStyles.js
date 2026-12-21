export const buttonBase =
  "group inline-flex items-center justify-center gap-2.5 rounded-xl font-sans text-[0.78rem] font-semibold tracking-[0.01em] transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0";

export const buttonVariants = {
  dark: "bg-espresso text-ivory shadow-[0_12px_26px_-16px_rgba(47,40,34,0.85)] hover:bg-terracotta hover:shadow-[0_14px_30px_-16px_rgba(180,83,50,0.85)]",
  light: "bg-ivory text-espresso shadow-[0_12px_28px_-18px_rgba(0,0,0,0.7)] hover:bg-sand-light",
  outline:
    "border border-charcoal/15 bg-cream text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.04)] hover:border-charcoal/35 hover:bg-white",
  danger: "bg-terracotta text-ivory shadow-[0_12px_26px_-16px_rgba(180,83,50,0.9)] hover:bg-espresso",
};

export const buttonSizes = {
  compact: "min-h-10 px-5 py-2.5",
  default: "min-h-12 px-6 py-3",
};

export function buttonClassName({ variant = "dark", compact = false, className = "" }) {
  return `${buttonBase} ${compact ? buttonSizes.compact : buttonSizes.default} ${
    buttonVariants[variant] ?? buttonVariants.dark
  } ${className}`;
}
