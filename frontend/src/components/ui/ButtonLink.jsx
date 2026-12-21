import { Link } from "react-router-dom";
import { ArrowUpRight } from "./Icons";
import { buttonClassName } from "./buttonStyles";

export default function ButtonLink({
  to,
  href,
  children,
  variant = "dark",
  compact = false,
  className = "",
  onClick,
  ...rest
}) {
  const classes = buttonClassName({ variant, compact, className });
  const content = (
    <>
      <span>{children}</span>
      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <a href={href} onClick={onClick} className={classes} {...rest}>
      {content}
    </a>
  );
}
