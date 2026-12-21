import { roleBadgeClass, roleDescription, roleLabel } from "../../collaboration/roles";

export default function RoleBadge({ role, className = "", title }) {
  return (
    <span
      data-testid="role-badge"
      data-role={role}
      title={title ?? roleDescription(role)}
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-sans text-[0.66rem] font-semibold uppercase tracking-[0.08em] ${roleBadgeClass(role)} ${className}`}
    >
      {roleLabel(role)}
    </span>
  );
}
