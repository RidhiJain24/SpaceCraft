import { useEffect, useMemo, useRef, useState } from "react";
import { floorPlansApi } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useRealtime } from "../../context/RealtimeContext";
import { formatDate, getInitials } from "../../lib/format";
import {
  formatDateTime,
  formatInvitationExpiry,
  invitationStatusClass,
  invitationStatusLabel,
  roleDescription,
  roleLabel,
} from "../../collaboration/roles";
import Dialog from "../ui/Dialog";
import Eyebrow from "../ui/Eyebrow";
import { ShareIcon, ShieldIcon, UsersIcon } from "../ui/Icons";
import RoleBadge from "./RoleBadge";
import {
  FP_BTN,
  FP_BTN_DANGER,
  FP_BTN_OUTLINE,
  FP_BTN_QUIET,
  FP_INPUT,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
  SubHeading,
} from "../../floorplan/ui";

export default function ShareDialog({
  floorPlanId,
  floorPlanName = "",
  onClose,
  onAccessChanged,
  presence = [],
}) {
  const { user } = useAuth();
  const { socket } = useRealtime();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);
  const hasDataRef = useRef(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("editor");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteFieldErrors, setInviteFieldErrors] = useState({});
  const [inviteSuccess, setInviteSuccess] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [confirmTransferId, setConfirmTransferId] = useState(null);

  const requestRefresh = () => setRefreshToken((token) => token + 1);

  useEffect(() => {
    let cancelled = false;
    const initial = !hasDataRef.current;
    if (initial) setLoading(true);
    else setRefreshing(true);

    floorPlansApi
      .listCollaborators(floorPlanId)
      .then((result) => {
        if (cancelled) return;
        hasDataRef.current = true;
        setData(result);
        setLoadError("");
        setLoading(false);
        setRefreshing(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoading(false);
        setRefreshing(false);
        if (error?.status === 401) return;
        const message =
          error?.status === 404 || error?.status === 403
            ? "You no longer have access to this floor plan's sharing settings."
            : error?.message || "We couldn't load sharing settings just now.";
        if (!hasDataRef.current) setLoadError(message);
        else setActionError(message);
      });

    return () => {
      cancelled = true;
    };
  }, [floorPlanId, refreshToken]);

  useEffect(() => {
    if (!socket) return undefined;
    const matches = (payload) =>
      String(payload?.floorPlanId ?? "") === String(floorPlanId ?? "");
    const handleChange = (payload) => {
      if (matches(payload)) requestRefresh();
    };
    socket.on("collaboration:changed", handleChange);
    socket.on("floorplan:access-changed", handleChange);
    socket.on("floorplan:access-revoked", handleChange);
    return () => {
      socket.off("collaboration:changed", handleChange);
      socket.off("floorplan:access-changed", handleChange);
      socket.off("floorplan:access-revoked", handleChange);
    };
  }, [socket, floorPlanId]);

  const access = data?.access ?? null;
  const canManage = Boolean(access?.canManage);
  const members = data?.members ?? [];
  const invitations = data?.invitations ?? [];
  const pendingInvitations = invitations.filter((entry) => entry.status === "pending");
  const pastInvitations = invitations.filter((entry) => entry.status !== "pending");
  const limits = data?.limits ?? null;

  const presenceById = useMemo(() => {
    const map = new Map();
    for (const entry of presence ?? []) {
      map.set(String(entry.userId), entry);
    }
    return map;
  }, [presence]);

  let expiryNote = "Invitations expire automatically.";
  if (limits?.invitationTtlHours) {
    const hours = limits.invitationTtlHours;
    if (hours >= 24 && hours % 24 === 0) {
      const days = hours / 24;
      expiryNote = `Invitations expire after ${days} ${days === 1 ? "day" : "days"}.`;
    } else {
      expiryNote = `Invitations expire after ${hours} ${hours === 1 ? "hour" : "hours"}.`;
    }
  }

  const handleInvite = async (event) => {
    event.preventDefault();
    if (inviteBusy) return;
    setInviteError("");
    setInviteSuccess("");
    setInviteFieldErrors({});
    setActionError("");
    setActionMessage("");
    const email = inviteEmail.trim();
    if (!email) {
      setInviteFieldErrors({
        email: "Enter the email address of a registered SpaceCraft user.",
      });
      return;
    }
    setInviteBusy(true);
    try {
      const result = await floorPlansApi.invite(floorPlanId, {
        email,
        role: inviteRole,
      });
      setInviteSuccess(result?.message || `Invitation sent to ${email}.`);
      setInviteEmail("");
      requestRefresh();
    } catch (error) {
      if (error?.status === 401) return;
      setInviteError(
        error?.message || "We couldn't send that invitation. Please try again.",
      );
      if (error?.errors) setInviteFieldErrors(error.errors);
      if (error?.code === "INVITATION_EXISTS" || error?.code === "ALREADY_MEMBER") {
        requestRefresh();
      }
    } finally {
      setInviteBusy(false);
    }
  };

  const handleRoleChange = async (member, nextRole) => {
    if (busyKey) return;
    const previousRole = member.role;
    setBusyKey(`role:${member.userId}`);
    setActionError("");
    setActionMessage("");
    setData((previous) =>
      previous
        ? {
            ...previous,
            members: previous.members.map((entry) =>
              entry.userId === member.userId ? { ...entry, role: nextRole } : entry,
            ),
          }
        : previous,
    );
    try {
      const result = await floorPlansApi.changeCollaboratorRole(
        floorPlanId,
        member.userId,
        nextRole,
      );
      setActionMessage(result?.message || "Collaborator access updated.");
      if (String(member.userId) === String(user?.id)) onAccessChanged?.();
      requestRefresh();
    } catch (error) {
      if (error?.status === 401) return;
      setData((previous) =>
        previous
          ? {
              ...previous,
              members: previous.members.map((entry) =>
                entry.userId === member.userId
                  ? { ...entry, role: previousRole }
                  : entry,
              ),
            }
          : previous,
      );
      setActionError(
        error?.message || "We couldn't update that role. Please try again.",
      );
      if (error?.status === 403 || error?.status === 404) requestRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const handleRemove = async (member) => {
    if (busyKey) return;
    setBusyKey(`remove:${member.userId}`);
    setActionError("");
    setActionMessage("");
    try {
      const result = await floorPlansApi.removeCollaborator(floorPlanId, member.userId);
      setActionMessage(result?.message || `${member.name} no longer has access.`);
      setConfirmRemoveId(null);
      requestRefresh();
    } catch (error) {
      if (error?.status === 401) return;
      setActionError(
        error?.message || "We couldn't remove that collaborator. Please try again.",
      );
      setConfirmRemoveId(null);
      if (error?.status === 403 || error?.status === 404) requestRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const handleRevokeInvitation = async (invitation) => {
    if (busyKey) return;
    setBusyKey(`revoke:${invitation.id}`);
    setActionError("");
    setActionMessage("");
    try {
      const result = await floorPlansApi.revokeInvitation(floorPlanId, invitation.id);
      setActionMessage(result?.message || "Invitation revoked.");
      requestRefresh();
    } catch (error) {
      if (error?.status === 401) return;
      setActionError(
        error?.message || "We couldn't revoke that invitation. Please try again.",
      );
      if ([403, 404, 409].includes(error?.status)) requestRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const handleTransfer = async (member) => {
    if (busyKey) return;
    setBusyKey(`transfer:${member.userId}`);
    setActionError("");
    setActionMessage("");
    try {
      const result = await floorPlansApi.transferOwnership(floorPlanId, member.userId);
      setActionMessage(
        result?.message ||
          `Ownership transferred to ${member.name}. You're now an Editor.`,
      );
      setConfirmTransferId(null);
      onAccessChanged?.();
      requestRefresh();
    } catch (error) {
      if (error?.status === 401) return;
      setActionError(
        error?.message || "We couldn't transfer ownership. Please try again.",
      );
      setConfirmTransferId(null);
      if (error?.status === 403 || error?.status === 404) requestRefresh();
    } finally {
      setBusyKey("");
    }
  };

  return (
    <Dialog
      onClose={onClose}
      labelledBy="share-dialog-title"
      dialogClassName="w-[calc(100%-1.5rem)] max-w-2xl"
      bodyClassName="relative max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8"
    >
      <div data-testid="share-dialog" data-floor-plan-id={floorPlanId}>
        <Eyebrow>Collaboration</Eyebrow>
        <div className="mt-3 flex items-start gap-3 pr-10">
          <span className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-terracotta/20 bg-terracotta/[0.07] text-terracotta sm:inline-flex">
            <ShareIcon className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h2
              id="share-dialog-title"
              className="font-display text-[2rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
            >
              Share this floor plan
            </h2>
            {floorPlanName && (
              <p className="mt-1 truncate font-display text-[0.98rem] italic text-terracotta">
                {floorPlanName}
              </p>
            )}
            <p className="mt-2 text-[0.84rem] leading-relaxed text-taupe">
              Invite registered SpaceCraft users to view or edit together. You stay in control of
              who has access.
            </p>
          </div>
        </div>

        {refreshing && data && (
          <p
            data-testid="share-refreshing"
            className="mt-3 flex items-center gap-2 font-sans text-[0.7rem] font-medium text-taupe"
          >
            <span
              className="h-3 w-3 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            Updating access list…
          </p>
        )}

        {loading && !data && (
          <div
            data-testid="share-dialog-loading"
            className="mt-6 flex items-center gap-3 rounded-2xl border border-charcoal/10 bg-linen/60 px-4 py-5 text-[0.82rem] text-taupe"
          >
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            Loading members and invitations…
          </div>
        )}

        {!loading && loadError && !data && (
          <div className="mt-6" data-testid="share-dialog-error">
            <InlineNote tone="error">{loadError}</InlineNote>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={requestRefresh} className={`${FP_BTN} h-8 rounded-lg px-3.5`}>
                Try again
              </button>
              <button type="button" onClick={onClose} className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3.5`}>
                Close
              </button>
            </div>
          </div>
        )}

        {data && (
          <div className="mt-6 flex flex-col gap-6">
            <section
              aria-label="Your access"
              data-testid="share-your-access"
              className="flex flex-wrap items-start gap-3 rounded-2xl border border-charcoal/10 bg-linen/60 px-4 py-3.5"
            >
              <ShieldIcon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-terracotta" />
              <div className="min-w-0 flex-1 basis-52">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-taupe">
                    Your access
                  </span>
                  <RoleBadge role={access?.role ?? "viewer"} />
                </div>
                <p className="mt-1.5 text-[0.78rem] leading-relaxed text-taupe">
                  {roleDescription(access?.role)}
                </p>
              </div>
            </section>

            {actionMessage && (
              <InlineNote tone="success" testId="share-action-message">
                {actionMessage}
              </InlineNote>
            )}
            {actionError && (
              <InlineNote tone="error" testId="share-action-error">
                {actionError}
              </InlineNote>
            )}

            {canManage && (
              <section aria-labelledby="share-invite-heading">
                <SubHeading>
                  <span id="share-invite-heading">Invite someone</span>
                </SubHeading>
                <form onSubmit={handleInvite} className="mt-3 flex flex-col gap-3" noValidate>
                  <div className="grid gap-3 sm:grid-cols-[1.5fr_0.85fr]">
                    <label className="block" htmlFor="invite-email">
                      <span className={FP_LABEL}>Email address</span>
                      <input
                        id="invite-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="off"
                        placeholder="teammate@example.com"
                        data-testid="invite-email-input"
                        value={inviteEmail}
                        maxLength={254}
                        aria-invalid={Boolean(inviteFieldErrors.email)}
                        onChange={(event) => {
                          setInviteEmail(event.target.value);
                          if (inviteFieldErrors.email) {
                            setInviteFieldErrors((previous) => ({ ...previous, email: undefined }));
                          }
                        }}
                        className={`${FP_INPUT} mt-1.5`}
                      />
                      {inviteFieldErrors.email && (
                        <span
                          data-testid="invite-email-error"
                          className="mt-1 block text-[0.72rem] leading-snug text-terracotta"
                        >
                          {inviteFieldErrors.email}
                        </span>
                      )}
                    </label>
                    <label className="block" htmlFor="invite-role">
                      <span className={FP_LABEL}>Access level</span>
                      <select
                        id="invite-role"
                        name="role"
                        data-testid="invite-role-select"
                        value={inviteRole}
                        onChange={(event) => setInviteRole(event.target.value)}
                        className={`${FP_SELECT} mt-1.5`}
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </label>
                  </div>
                  <p className="text-[0.74rem] leading-relaxed text-taupe" data-testid="invite-role-description">
                    <span className="font-semibold text-charcoal">{roleLabel(inviteRole)}:</span>{" "}
                    {roleDescription(inviteRole)}
                  </p>
                  {inviteFieldErrors.role && (
                    <p data-testid="invite-role-error" className="text-[0.72rem] text-terracotta">
                      {inviteFieldErrors.role}
                    </p>
                  )}
                  {inviteError && (
                    <InlineNote tone="error" testId="invite-error">
                      {inviteError}
                    </InlineNote>
                  )}
                  {inviteSuccess && (
                    <InlineNote tone="success" testId="invite-success">
                      {inviteSuccess}
                    </InlineNote>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[0.72rem] leading-relaxed text-taupe">
                      Only registered SpaceCraft accounts can be invited. {expiryNote}
                    </p>
                    <button
                      type="submit"
                      data-testid="send-invitation"
                      disabled={inviteBusy}
                      className={`${FP_BTN} h-9 rounded-xl px-4`}
                    >
                      {inviteBusy ? "Sending…" : "Send invitation"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {!canManage && (
              <InlineNote testId="share-readonly-note">
                Only the floor plan owner can invite people, change roles, remove members or
                transfer ownership. You can see who else has access.
              </InlineNote>
            )}

            <section aria-labelledby="share-members-heading">
              <SubHeading
                right={
                  <span className="font-sans text-[0.68rem] font-semibold text-taupe">
                    {members.length} {members.length === 1 ? "person" : "people"}
                  </span>
                }
              >
                <span id="share-members-heading">People with access</span>
              </SubHeading>
              <ul className="mt-3 flex flex-col gap-2.5" data-testid="share-members-list">
                {members.map((member) => {
                  const isSelf = String(member.userId) === String(user?.id);
                  const online = presenceById.get(String(member.userId));
                  const rowBusy = busyKey.endsWith(`:${member.userId}`);
                  return (
                    <li
                      key={member.userId}
                      data-testid="share-member-row"
                      data-user-id={member.userId}
                      data-role={member.role}
                      className="rounded-2xl border border-charcoal/10 bg-cream p-3.5"
                    >
                      <div className="flex flex-wrap items-start gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-charcoal/10 bg-parchment font-sans text-[0.72rem] font-semibold text-charcoal">
                          {getInitials(member.name)}
                        </span>
                        <div className="min-w-0 flex-1 basis-40">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="truncate font-sans text-[0.84rem] font-semibold text-charcoal">
                              {member.name}
                              {isSelf ? " (you)" : ""}
                            </span>
                            {member.isOwner && (
                              <RoleBadge role="owner" />
                            )}
                            {online && (
                              <span
                                data-testid={`share-member-presence-${member.userId}`}
                                data-status={online.status}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-sans text-[0.64rem] font-semibold ${
                                  online.status === "editing"
                                    ? "border-terracotta/30 bg-terracotta/[0.08] text-terracotta"
                                    : "border-olive/35 bg-olive/[0.09] text-[#55603f]"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    online.status === "editing" ? "bg-terracotta" : "bg-olive"
                                  }`}
                                  aria-hidden="true"
                                />
                                {online.status === "editing" ? "Editing now" : "Viewing now"}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[0.74rem] text-taupe">
                            {member.email || (canManage ? "No email available" : `Role: ${roleLabel(member.role)}`)}
                          </p>
                          {!member.isOwner && member.addedAt && (
                            <p className="mt-0.5 text-[0.68rem] text-taupe/85">
                              Added {formatDate(member.addedAt)}
                            </p>
                          )}
                        </div>

                        {canManage && !member.isOwner ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <label className="sr-only" htmlFor={`member-role-${member.userId}`}>
                              Role for {member.name}
                            </label>
                            <select
                              id={`member-role-${member.userId}`}
                              data-testid={`member-role-select-${member.userId}`}
                              value={member.role}
                              disabled={busyKey === `role:${member.userId}`}
                              onChange={(event) => handleRoleChange(member, event.target.value)}
                              className={`${FP_SELECT} h-8 w-[6.4rem] text-[0.74rem]`}
                            >
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </select>
                            <button
                              type="button"
                              data-testid={`transfer-ownership-${member.userId}`}
                              onClick={() => {
                                setConfirmRemoveId(null);
                                setConfirmTransferId(member.userId);
                                setActionMessage("");
                                setActionError("");
                              }}
                              disabled={rowBusy}
                              className={`${FP_BTN_QUIET} h-8`}
                            >
                              Make owner
                            </button>
                            <button
                              type="button"
                              data-testid={`remove-member-${member.userId}`}
                              onClick={() => {
                                setConfirmTransferId(null);
                                setConfirmRemoveId(member.userId);
                                setActionMessage("");
                                setActionError("");
                              }}
                              disabled={rowBusy}
                              className={`${FP_BTN_DANGER} h-8`}
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <span className="self-center font-sans text-[0.7rem] font-semibold text-taupe">
                            {member.isOwner ? "Plan owner · full control" : roleLabel(member.role)}
                          </span>
                        )}
                      </div>

                      {canManage && !member.isOwner && confirmRemoveId === member.userId && (
                        <div
                          data-testid={`confirm-remove-panel-${member.userId}`}
                          className="mt-3 rounded-xl border border-terracotta/25 bg-terracotta/[0.06] px-3.5 py-3"
                        >
                          <p className="text-[0.78rem] leading-relaxed text-charcoal">
                            Remove <span className="font-semibold">{member.name}</span>? They&rsquo;ll
                            immediately lose access to this floor plan.
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-testid={`confirm-remove-member-${member.userId}`}
                              onClick={() => handleRemove(member)}
                              disabled={busyKey === `remove:${member.userId}`}
                              className={`${FP_BTN} h-8 rounded-lg bg-terracotta px-3`}
                            >
                              {busyKey === `remove:${member.userId}` ? "Removing…" : "Remove access"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              disabled={busyKey === `remove:${member.userId}`}
                              className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {canManage && !member.isOwner && confirmTransferId === member.userId && (
                        <div
                          data-testid={`confirm-transfer-panel-${member.userId}`}
                          className="mt-3 rounded-xl border border-[#b9893c]/35 bg-[#b9893c]/[0.08] px-3.5 py-3"
                        >
                          <p className="text-[0.78rem] leading-relaxed text-charcoal">
                            Make <span className="font-semibold">{member.name}</span> the owner? They
                            will get full control, including sharing and deleting this floor plan.
                            You&rsquo;ll become an Editor and can&rsquo;t undo this yourself.
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-testid={`confirm-transfer-ownership-${member.userId}`}
                              onClick={() => handleTransfer(member)}
                              disabled={busyKey === `transfer:${member.userId}`}
                              className={`${FP_BTN} h-8 rounded-lg px-3`}
                            >
                              {busyKey === `transfer:${member.userId}`
                                ? "Transferring…"
                                : "Transfer ownership"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmTransferId(null)}
                              disabled={busyKey === `transfer:${member.userId}`}
                              className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {canManage && (
              <section aria-labelledby="share-pending-heading">
                <SubHeading
                  right={
                    <span className="font-sans text-[0.68rem] font-semibold text-taupe">
                      {pendingInvitations.length} pending
                    </span>
                  }
                >
                  <span id="share-pending-heading">Pending invitations</span>
                </SubHeading>
                {pendingInvitations.length === 0 ? (
                  <p
                    data-testid="pending-invitations-empty"
                    className="mt-3 rounded-xl border border-dashed border-charcoal/15 bg-linen/40 px-3.5 py-3 text-[0.78rem] text-taupe"
                  >
                    No pending invitations. Send one above and it will wait here until it&rsquo;s
                    accepted, declined, revoked or expires.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2" data-testid="pending-invitations-list">
                    {pendingInvitations.map((invitation) => (
                      <li
                        key={invitation.id}
                        data-testid={`pending-invitation-${invitation.id}`}
                        data-invitation-id={invitation.id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-charcoal/10 bg-linen/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1 basis-44">
                          <p className="truncate font-sans text-[0.8rem] font-semibold text-charcoal">
                            {invitation.email}
                          </p>
                          <p className="mt-0.5 text-[0.68rem] text-taupe">
                            {formatInvitationExpiry(invitation.expiresAt)}
                            {invitation.createdAt ? ` · Sent ${formatDate(invitation.createdAt)}` : ""}
                          </p>
                        </div>
                        <RoleBadge role={invitation.role} />
                        <button
                          type="button"
                          data-testid={`revoke-invitation-${invitation.id}`}
                          onClick={() => handleRevokeInvitation(invitation)}
                          disabled={busyKey === `revoke:${invitation.id}`}
                          className={`${FP_BTN_DANGER} h-8`}
                        >
                          {busyKey === `revoke:${invitation.id}` ? "Revoking…" : "Revoke"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {canManage && pastInvitations.length > 0 && (
              <section aria-labelledby="share-activity-heading">
                <SubHeading
                  right={
                    <span className="font-sans text-[0.68rem] font-semibold text-taupe">
                      {pastInvitations.length}
                    </span>
                  }
                >
                  <span id="share-activity-heading">Recent invitation activity</span>
                </SubHeading>
                <ul className="mt-3 flex flex-col gap-1.5" data-testid="invitation-activity-list">
                  {pastInvitations.map((invitation) => (
                    <li
                      key={invitation.id}
                      data-testid={`invitation-activity-${invitation.id}`}
                      data-status={invitation.status}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-charcoal/8 bg-cream px-3.5 py-2"
                    >
                      <span className="min-w-0 flex-1 basis-40 truncate font-sans text-[0.76rem] font-medium text-charcoal">
                        {invitation.email}
                      </span>
                      <RoleBadge role={invitation.role} />
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.06em] ${invitationStatusClass(invitation.status)}`}
                      >
                        {invitationStatusLabel(invitation.status)}
                      </span>
                      <span className="shrink-0 text-[0.66rem] text-taupe">
                        {formatDateTime(invitation.respondedAt ?? invitation.expiresAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-charcoal/10 pt-4">
              <p className="flex min-w-0 basis-60 items-start gap-2 text-[0.72rem] leading-relaxed text-taupe">
                <UsersIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Invitations are tied to the invited email address and can only be accepted by that
                  registered account. Changes sync live to everyone viewing this floor plan.
                </span>
              </p>
              <button
                type="button"
                data-testid="share-dialog-close"
                onClick={onClose}
                className={`${FP_BTN_OUTLINE} h-9 rounded-xl px-4`}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
