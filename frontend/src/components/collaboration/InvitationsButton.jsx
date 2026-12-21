import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useRealtime } from "../../context/RealtimeContext";
import {
  formatInvitationExpiry,
  roleDescription,
} from "../../collaboration/roles";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import { BellIcon } from "../ui/Icons";
import RoleBadge from "./RoleBadge";
import { FP_BTN, FP_BTN_OUTLINE, InlineNote } from "../../floorplan/ui";

export function InvitationsDialog({ onClose }) {
  const navigate = useNavigate();
  const {
    invitations,
    invitationsLoading,
    invitationsError,
    refreshInvitations,
    acceptInvitation,
    declineInvitation,
  } = useRealtime();
  const [busy, setBusy] = useState(null);
  const [itemErrors, setItemErrors] = useState({});
  const [notice, setNotice] = useState("");

  const handleAccept = async (invitation) => {
    if (busy) return;
    setBusy({ id: invitation.id, action: "accept" });
    setNotice("");
    setItemErrors((previous) => ({ ...previous, [invitation.id]: "" }));
    try {
      const data = await acceptInvitation(invitation.id);
      const targetId = data?.floorPlan?.id ?? invitation.floorPlanId;
      onClose?.();
      navigate(`/floor-plans/${targetId}`);
    } catch (error) {
      setItemErrors((previous) => ({
        ...previous,
        [invitation.id]:
          error?.message || "We couldn't accept that invitation. Please try again.",
      }));
    } finally {
      setBusy(null);
    }
  };

  const handleDecline = async (invitation) => {
    if (busy) return;
    setBusy({ id: invitation.id, action: "decline" });
    setNotice("");
    setItemErrors((previous) => ({ ...previous, [invitation.id]: "" }));
    try {
      const data = await declineInvitation(invitation.id);
      setNotice(data?.message || "Invitation declined.");
    } catch (error) {
      setItemErrors((previous) => ({
        ...previous,
        [invitation.id]:
          error?.message || "We couldn't decline that invitation. Please try again.",
      }));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      labelledBy="invitations-dialog-title"
      dialogClassName="w-[calc(100%-1.5rem)] max-w-xl"
      bodyClassName="relative max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8"
    >
      <div data-testid="invitations-dialog">
        <Eyebrow>Shared with you</Eyebrow>
        <div className="mt-3 flex items-start justify-between gap-4 pr-10">
          <div>
            <h2
              id="invitations-dialog-title"
              className="font-display text-[2rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
            >
              Invitations
            </h2>
            <p className="mt-2 text-[0.84rem] leading-relaxed text-taupe">
              Accept an invitation to join a teammate&rsquo;s floor plan. Your role takes effect as
              soon as you accept.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-taupe">
            Pending
            {invitations.length > 0 ? ` · ${invitations.length}` : ""}
          </span>
          <button
            type="button"
            data-testid="refresh-invitations"
            onClick={() => {
              setNotice("");
              refreshInvitations();
            }}
            disabled={invitationsLoading}
            className="rounded-lg px-2 py-1 font-sans text-[0.72rem] font-semibold text-terracotta transition-colors hover:bg-terracotta/[0.08] disabled:opacity-50"
          >
            {invitationsLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {notice && (
          <div className="mt-3">
            <InlineNote tone="success" testId="invitations-notice">
              {notice}
            </InlineNote>
          </div>
        )}

        {invitationsError && (
          <div className="mt-3" data-testid="invitations-error">
            <InlineNote tone="error">{invitationsError}</InlineNote>
            <button
              type="button"
              onClick={refreshInvitations}
              className={`${FP_BTN_OUTLINE} mt-2 h-8 rounded-lg px-3`}
            >
              Try again
            </button>
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2.5" data-testid="invitations-list">
          {invitationsLoading && invitations.length === 0 && !invitationsError && (
            <p
              data-testid="invitations-loading"
              className="flex items-center gap-2 rounded-xl border border-charcoal/10 bg-linen/60 px-4 py-4 text-[0.8rem] text-taupe"
            >
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
                aria-hidden="true"
              />
              Loading your invitations…
            </p>
          )}

          {!invitationsLoading && invitations.length === 0 && !invitationsError && (
            <div
              data-testid="invitations-empty"
              className="rounded-2xl border border-dashed border-charcoal/15 bg-linen/50 px-5 py-7 text-center"
            >
              <BellIcon className="mx-auto h-5 w-5 text-taupe" />
              <p className="mt-3 font-display text-[1.2rem] font-normal tracking-[-0.02em] text-charcoal">
                No pending invitations
              </p>
              <p className="mx-auto mt-1.5 max-w-sm text-[0.8rem] leading-relaxed text-taupe">
                When a floor plan owner invites your account by email, it will appear here for you
                to accept or decline.
              </p>
            </div>
          )}

          {invitations.map((invitation) => {
            const accepting = busy?.id === invitation.id && busy.action === "accept";
            const declining = busy?.id === invitation.id && busy.action === "decline";
            const itemBusy = accepting || declining;
            const itemError = itemErrors[invitation.id];
            return (
              <article
                key={invitation.id}
                data-testid={`invitation-item-${invitation.id}`}
                data-invitation-id={invitation.id}
                data-floor-plan-id={invitation.floorPlanId}
                className="rounded-2xl border border-charcoal/10 bg-cream p-4 shadow-[0_12px_30px_-26px_rgba(39,34,29,0.5)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-[1.2rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
                      {invitation.floorPlanName || "Shared floor plan"}
                    </h3>
                    <p className="mt-1 text-[0.78rem] text-taupe">
                      Invited by{" "}
                      <span className="font-semibold text-charcoal">
                        {invitation.inviter?.name || "the floor plan owner"}
                      </span>
                    </p>
                  </div>
                  <RoleBadge role={invitation.role} />
                </div>

                <p className="mt-2.5 text-[0.76rem] leading-relaxed text-taupe">
                  {roleDescription(invitation.role)}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[0.7rem] font-medium text-taupe">
                  <span data-testid="invitation-expiry">{formatInvitationExpiry(invitation.expiresAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Registration email required to accept</span>
                </div>

                {itemError && (
                  <p
                    role="alert"
                    data-testid={`invitation-error-${invitation.id}`}
                    className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta/[0.07] px-3 py-2 text-[0.76rem] leading-relaxed text-charcoal"
                  >
                    {itemError}
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    data-testid={`invitation-accept-${invitation.id}`}
                    onClick={() => handleAccept(invitation)}
                    disabled={Boolean(busy)}
                    className={`${FP_BTN} h-8 rounded-lg px-3.5`}
                  >
                    {accepting ? "Accepting…" : "Accept invitation"}
                  </button>
                  <button
                    type="button"
                    data-testid={`invitation-decline-${invitation.id}`}
                    onClick={() => handleDecline(invitation)}
                    disabled={Boolean(busy)}
                    className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3.5`}
                  >
                    {declining ? "Declining…" : "Decline"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}

export default function InvitationsButton({ compact = false, className = "" }) {
  const { invitationsCount } = useRealtime();
  const [open, setOpen] = useState(false);
  const label =
    invitationsCount > 0
      ? `Invitations (${invitationsCount} pending)`
      : "Invitations";

  return (
    <>
      <button
        type="button"
        data-testid="open-invitations"
        data-count={invitationsCount}
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
        className={`relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-charcoal/12 bg-cream font-sans text-[0.72rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/30 hover:bg-parchment/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
          compact ? "w-8 px-0" : "px-2.5"
        } ${className}`}
      >
        <BellIcon className="h-3.5 w-3.5" />
        {!compact && <span className="hidden lg:inline">Invites</span>}
        {invitationsCount > 0 && (
          <span
            data-testid="invitations-count"
            className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 font-sans text-[0.6rem] font-bold leading-none text-ivory shadow-[0_2px_6px_-2px_rgba(176,95,60,0.8)]"
          >
            {invitationsCount > 9 ? "9+" : invitationsCount}
          </span>
        )}
      </button>
      {open && <InvitationsDialog onClose={() => setOpen(false)} />}
    </>
  );
}
