import { getInitials } from "../../lib/format";
import { roleLabel } from "../../collaboration/roles";

const MAX_VISIBLE = 4;

function presenceTitle(member, isSelf) {
  const status = member.status === "editing" ? "Editing" : "Viewing";
  return `${member.name}${isSelf ? " (you)" : ""} · ${roleLabel(member.role)} · ${status}`;
}

export default function PresenceCluster({
  presence = [],
  currentUserId = null,
  joined = false,
  showCount = true,
  className = "",
}) {
  if (!joined || presence.length === 0) return null;

  const visible = presence.slice(0, MAX_VISIBLE);
  const overflow = presence.length - visible.length;
  const editingCount = presence.filter((member) => member.status === "editing").length;
  const viewingCount = presence.length - editingCount;
  const summary = `${presence.length} ${presence.length === 1 ? "person" : "people"} here — ${editingCount} editing, ${viewingCount} viewing`;

  return (
    <div
      role="group"
      aria-label={summary}
      title={summary}
      data-testid="presence-cluster"
      data-count={presence.length}
      className={`flex shrink-0 items-center gap-1.5 ${className}`}
    >
      <div className="flex items-center -space-x-1.5">
        {visible.map((member) => {
          const isSelf = currentUserId && String(member.userId) === String(currentUserId);
          const editing = member.status === "editing";
          return (
            <span
              key={member.userId}
              data-testid="presence-member"
              data-user-id={member.userId}
              data-role={member.role}
              data-status={member.status}
              title={presenceTitle(member, isSelf)}
              className={`relative inline-flex h-7 w-7 items-center justify-center rounded-full border-2 bg-parchment font-sans text-[0.62rem] font-semibold text-charcoal shadow-[0_4px_10px_-8px_rgba(39,34,29,0.8)] ${
                isSelf ? "border-terracotta/70" : "border-cream"
              }`}
            >
              {getInitials(member.name)}
              <span
                aria-hidden="true"
                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-cream ${
                  editing ? "bg-terracotta" : "bg-olive"
                }`}
              />
            </span>
          );
        })}
        {overflow > 0 && (
          <span
            data-testid="presence-overflow"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-cream bg-linen font-sans text-[0.6rem] font-semibold text-taupe"
          >
            +{overflow}
          </span>
        )}
      </div>
      {showCount && (
        <span
          data-testid="presence-summary"
          className="hidden font-sans text-[0.68rem] font-medium text-taupe xl:inline"
        >
          {presence.length} online
        </span>
      )}
    </div>
  );
}
