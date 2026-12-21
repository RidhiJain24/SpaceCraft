import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { floorPlansApi } from "../../lib/api";
import { useRealtime } from "../../context/RealtimeContext";
import { getClientId } from "../../lib/realtime";
import { formatDateTime, roleLabel } from "../../collaboration/roles";
import {
  ROOM_TYPE_LABELS,
  formatArea,
  formatMoney,
  formatNumber,
} from "../../floorplan/constants";
import { hydratePlan } from "../../floorplan/planUtils";
import FloorCanvas from "../../floorplan/FloorCanvas";
import Dialog from "../ui/Dialog";
import {
  ArrowLeftIcon,
  CloseIcon,
  EyeIcon,
  HistoryIcon,
  SearchIcon,
  TrashIcon,
} from "../ui/Icons";
import {
  FP_BTN,
  FP_BTN_DANGER,
  FP_BTN_OUTLINE,
  FP_INPUT,
  FP_LABEL,
  InlineNote,
} from "../../floorplan/ui";

const PAGE_SIZE = 20;

const KIND_LABELS = {
  manual: "Manual",
  milestone: "Milestone",
  "before-structural-change": "Before layout change",
  recovery: "Recovery",
};

function sourceLabel(source) {
  return source === "manual" ? "Manual" : "Automatic";
}

function kindLabel(kind) {
  return KIND_LABELS[kind] ?? null;
}

function sourceBadgeClass(source) {
  return source === "manual"
    ? "border-terracotta/30 bg-terracotta/10 text-terracotta"
    : "border-olive/35 bg-olive/10 text-[#55603f]";
}

function SummaryStat({ label, value, testId }) {
  return (
    <div className="rounded-xl border border-charcoal/8 bg-cream px-3 py-2.5" data-testid={testId}>
      <p className="font-sans text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-taupe">
        {label}
      </p>
      <p className="mt-1 font-display text-[1.08rem] leading-tight text-charcoal">{value}</p>
    </div>
  );
}

function ConflictNotice({ message, conflict, onReloadLatest, onRefresh, testId }) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className="mt-3 rounded-xl border border-brass/50 bg-brass/[0.1] p-3.5 text-[0.77rem] leading-relaxed text-charcoal"
    >
      <p className="font-semibold">A newer revision exists on the server.</p>
      <p className="mt-1">{message}</p>
      {conflict && conflict.currentRevision !== undefined && conflict.currentRevision !== null && (
        <p className="mt-1 text-taupe">
          Latest revision: r{conflict.currentRevision}
          {conflict.updatedBy?.name ? ` · updated by ${conflict.updatedBy.name}` : ""}.
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {onReloadLatest && (
          <button
            type="button"
            data-testid={`${testId}-reload-latest`}
            onClick={onReloadLatest}
            className={`${FP_BTN} h-8 rounded-lg px-3`}
          >
            Reload latest floor plan
          </button>
        )}
        {onRefresh && (
          <button
            type="button"
            data-testid={`${testId}-refresh`}
            onClick={onRefresh}
            className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
          >
            Refresh history
          </button>
        )}
      </div>
    </div>
  );
}

export default function VersionHistoryDialog({
  floorPlanId,
  floorPlanName = "",
  canEdit = false,
  hasUnsavedDraft = false,
  expectedRevision = 0,
  getExpectedRevision,
  onClose,
  onRestored,
  onReloadLatest,
}) {
  const { socket } = useRealtime();

  const [versions, setVersions] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [listMeta, setListMeta] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");

  const [flash, setFlash] = useState("");
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleteBusyId, setDeleteBusyId] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveDescription, setSaveDescription] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveFieldErrors, setSaveFieldErrors] = useState({});
  const [duplicateVersion, setDuplicateVersion] = useState(null);
  const [saveConflict, setSaveConflict] = useState(null);

  const [previewVersion, setPreviewVersion] = useState(null);
  const [previewVersionId, setPreviewVersionId] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [previewTick, setPreviewTick] = useState(0);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState(null);

  const hasLoadedRef = useRef(false);
  const lastFilterRef = useRef(null);
  const listSeqRef = useRef(0);
  const previewSeqRef = useRef(0);

  const canManage = listMeta?.access
    ? Boolean(listMeta.access.canManageVersions)
    : Boolean(canEdit);
  const accessRole = listMeta?.access?.role ?? null;
  const busy = saveBusy || restoreBusy || Boolean(deleteBusyId);

  const resolveExpectedRevision = useCallback(() => {
    const value =
      typeof getExpectedRevision === "function" ? getExpectedRevision() : expectedRevision;
    return Number.isInteger(value) && value >= 0 ? value : 0;
  }, [expectedRevision, getExpectedRevision]);

  const handleClose = useCallback(() => {
    if (busy) return;
    onClose?.();
  }, [busy, onClose]);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = window.setTimeout(() => setFlash(""), 5200);
    return () => window.clearTimeout(timer);
  }, [flash]);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(searchInput.trim()), 240);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadPage = useCallback(
    async (targetPage, { append = false } = {}) => {
      const seq = ++listSeqRef.current;
      if (append) setLoadingMore(true);
      else if (hasLoadedRef.current) setRefreshing(true);
      else setLoading(true);
      setListError("");
      try {
        const params = { page: targetPage, limit: PAGE_SIZE };
        if (query) params.q = query;
        if (sourceFilter !== "all") params.source = sourceFilter;
        const data = await floorPlansApi.listVersions(floorPlanId, params);
        if (seq !== listSeqRef.current) return;
        hasLoadedRef.current = true;
        const rows = Array.isArray(data?.versions) ? data.versions : [];
        if (append) {
          setVersions((previous) => {
            const seen = new Set(previous.map((entry) => entry.id));
            return [...previous, ...rows.filter((entry) => !seen.has(entry.id))];
          });
        } else {
          setVersions(rows);
        }
        setTotal(typeof data?.total === "number" ? data.total : rows.length);
        setHasMore(Boolean(data?.hasMore));
        setPage(typeof data?.page === "number" ? data.page : targetPage);
        setListMeta({
          latestVersionNumber: data?.latestVersionNumber ?? null,
          currentRevision: data?.currentRevision ?? null,
          policy: data?.policy ?? null,
          access: data?.access ?? null,
        });
      } catch (error) {
        if (seq !== listSeqRef.current) return;
        if (error?.status === 401) return;
        setListError(
          error?.message || "We couldn't load version history just now. Please try again.",
        );
      } finally {
        if (seq === listSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [floorPlanId, query, sourceFilter],
  );

  useEffect(() => {
    const filterKey = `${query}|${sourceFilter}`;
    if (lastFilterRef.current !== filterKey) {
      lastFilterRef.current = filterKey;
      hasLoadedRef.current = false;
      listSeqRef.current += 1;
      setVersions([]);
      setTotal(0);
      setHasMore(false);
      setPage(1);
      setLoading(true);
      setListError("");
      setDeleteTargetId(null);
      setDeleteError("");
      setFlash("");
    }
    loadPage(1, { append: false });
  }, [loadPage, refreshTick]);

  useEffect(() => {
    if (!socket) return undefined;
    const matches = (payload) =>
      String(payload?.floorPlanId ?? "") === String(floorPlanId ?? "");
    const handleVersionsChanged = (payload) => {
      if (matches(payload)) {
        hasLoadedRef.current = true;
        setRefreshTick((tick) => tick + 1);
      }
    };
    const handleRestored = (payload) => {
      if (!matches(payload)) return;
      hasLoadedRef.current = true;
      setRefreshTick((tick) => tick + 1);
      setPreviewTick((tick) => tick + 1);
    };
    socket.on("floorplan:versions-changed", handleVersionsChanged);
    socket.on("floorplan:restored", handleRestored);
    return () => {
      socket.off("floorplan:versions-changed", handleVersionsChanged);
      socket.off("floorplan:restored", handleRestored);
    };
  }, [socket, floorPlanId]);

  useEffect(() => {
    if (!previewVersionId) return undefined;
    let cancelled = false;
    const seq = ++previewSeqRef.current;
    setPreviewLoading(true);
    setPreviewError("");
    floorPlansApi
      .getVersion(floorPlanId, previewVersionId)
      .then((data) => {
        if (cancelled || seq !== previewSeqRef.current) return;
        setPreviewData(data);
        setPreviewLoading(false);
      })
      .catch((error) => {
        if (cancelled || seq !== previewSeqRef.current) return;
        if (error?.status !== 401) {
          setPreviewError(
            error?.message || "We couldn't load this saved version for preview.",
          );
        }
        setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [floorPlanId, previewVersionId, previewTick]);

  const openPreview = useCallback((version) => {
    if (!version?.id) return;
    setFlash("");
    setDeleteTargetId(null);
    setDeleteError("");
    setConfirmRestore(false);
    setRestoreError(null);
    setPreviewData(null);
    setPreviewError("");
    setPreviewVersion(version);
    setPreviewVersionId(version.id);
  }, []);

  const closePreview = useCallback(() => {
    previewSeqRef.current += 1;
    setPreviewVersionId(null);
    setPreviewVersion(null);
    setPreviewData(null);
    setPreviewError("");
    setPreviewLoading(false);
    setConfirmRestore(false);
    setRestoreError(null);
    setRestoreBusy(false);
  }, []);

  const previewFloorPlan = previewData?.preview?.floorPlan ?? null;
  const hydratedPreview = useMemo(
    () => (previewFloorPlan ? hydratePlan(previewFloorPlan) : null),
    [previewFloorPlan],
  );

  const activeVersion = previewData?.version ?? previewVersion;
  const preview = previewData?.preview ?? null;
  const activeSummary = activeVersion?.summary ?? null;
  const previewEstimate = preview?.estimate ?? previewFloorPlan?.estimate ?? null;
  const previewCurrency =
    previewEstimate?.currency ?? activeSummary?.currency ?? "INR";
  const previewTotal = previewEstimate?.total ?? activeSummary?.estimatedTotal ?? 0;
  const previewBudget =
    previewFloorPlan?.budget?.total ?? activeSummary?.budgetTotal ?? 0;
  const previewMatchesCurrent = Boolean(preview?.matchesCurrent);

  const handleSaveSubmit = async (event) => {
    event?.preventDefault?.();
    if (saveBusy) return;
    const name = saveName.trim();
    const description = saveDescription.trim();
    const fieldErrors = {};
    if (!name) fieldErrors.name = "Enter a name for this version.";
    else if (name.length > 80) {
      fieldErrors.name = "Version name must be 80 characters or fewer.";
    }
    if (description.length > 500) {
      fieldErrors.description = "Description must be 500 characters or fewer.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      setSaveFieldErrors(fieldErrors);
      setSaveError("");
      setDuplicateVersion(null);
      setSaveConflict(null);
      return;
    }
    setSaveBusy(true);
    setSaveError("");
    setSaveFieldErrors({});
    setDuplicateVersion(null);
    setSaveConflict(null);
    setFlash("");
    try {
      const data = await floorPlansApi.createVersion(
        floorPlanId,
        { name, description, expectedRevision: resolveExpectedRevision() },
        { headers: { "X-Client-Id": getClientId() } },
      );
      setSaveName("");
      setSaveDescription("");
      setSaveOpen(false);
      setFlash(data?.message || "Version saved.");
      hasLoadedRef.current = true;
      setRefreshTick((tick) => tick + 1);
    } catch (error) {
      if (error?.status === 401) return;
      if (error?.code === "VALIDATION_ERROR") {
        setSaveFieldErrors(error.errors ?? {});
        setSaveError(error.message || "Please review the version details.");
      } else if (error?.code === "DUPLICATE_VERSION") {
        setSaveError(
          error.message || "This exact floor plan state is already saved as a version.",
        );
        setDuplicateVersion(error.details?.existingVersion ?? null);
      } else if (error?.code === "REVISION_CONFLICT") {
        setSaveError(
          error.message ||
            "This floor plan was updated by someone else. Reload the latest version before saving a new version.",
        );
        setSaveConflict(error.conflict ?? {});
      } else {
        setSaveError(error?.message || "We couldn't save this version just now.");
      }
    } finally {
      setSaveBusy(false);
    }
  };

  const handleDelete = async (version) => {
    if (!version?.id || deleteBusyId) return;
    setDeleteBusyId(version.id);
    setDeleteError("");
    try {
      const data = await floorPlansApi.deleteVersion(floorPlanId, version.id, {
        headers: { "X-Client-Id": getClientId() },
      });
      setDeleteTargetId(null);
      setFlash(data?.message || `Version ${version.versionNumber} deleted.`);
      hasLoadedRef.current = true;
      setRefreshTick((tick) => tick + 1);
    } catch (error) {
      if (error?.status === 401) return;
      setDeleteError(error?.message || "We couldn't delete this version just now.");
      if (error?.code === "VERSION_PROTECTED" || error?.code === "VERSION_NOT_FOUND") {
        hasLoadedRef.current = true;
        setRefreshTick((tick) => tick + 1);
      }
    } finally {
      setDeleteBusyId("");
    }
  };

  const handleRestore = async () => {
    if (restoreBusy || !activeVersion?.id) return;
    setRestoreBusy(true);
    setRestoreError(null);
    try {
      const data = await floorPlansApi.restoreVersion(
        floorPlanId,
        activeVersion.id,
        { expectedRevision: resolveExpectedRevision(), confirm: true },
        { headers: { "X-Client-Id": getClientId() } },
      );
      onRestored?.(data);
      onClose?.();
    } catch (error) {
      if (error?.status === 401) return;
      setRestoreError({
        code: error?.code ?? null,
        status: error?.status ?? 0,
        message: error?.message || "We couldn't restore this version just now.",
        conflict: error?.conflict ?? null,
      });
      if (error?.code === "VERSION_NOT_FOUND" || error?.status === 404) {
        setPreviewTick((tick) => tick + 1);
      }
    } finally {
      setRestoreBusy(false);
    }
  };

  const reloadLatestAndClose = () => {
    onReloadLatest?.();
    onClose?.();
  };

  const clearFilters = () => {
    setSearchInput("");
    setQuery("");
    setSourceFilter("all");
  };

  const renderList = () => {
    const filtered = Boolean(query) || sourceFilter !== "all";
    const policy = listMeta?.policy;
    return (
      <div className="p-5 sm:p-7" data-testid="version-history-list-view">
        {flash && (
          <div className="mb-4">
            <InlineNote tone="success" testId="version-flash-message">
              {flash}
            </InlineNote>
          </div>
        )}

        {saveOpen && canManage && (
          <form
            onSubmit={handleSaveSubmit}
            noValidate
            data-testid="version-save-form"
            className="mb-5 rounded-2xl border border-charcoal/12 bg-ivory/75 p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                  Save a version
                </p>
                <p className="mt-1 text-[0.8rem] leading-relaxed text-taupe">
                  Snapshot the currently saved rooms, furniture, architecture, finishes and cost
                  settings.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close save version form"
                data-testid="version-save-close"
                onClick={() => {
                  if (!saveBusy) setSaveOpen(false);
                }}
                disabled={saveBusy}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-parchment hover:text-charcoal disabled:opacity-40"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            {hasUnsavedDraft && (
              <div className="mt-3">
                <InlineNote tone="warning" testId="version-unsaved-warning">
                  You have unsaved edits on this page. They aren&rsquo;t included in a saved
                  version &mdash; save the floor plan first if you want them captured.
                </InlineNote>
              </div>
            )}

            <div className="mt-4 grid gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="version-name-input" className={FP_LABEL}>
                    Version name <span className="text-terracotta">*</span>
                  </label>
                  <span className="font-sans text-[0.66rem] text-taupe">
                    {saveName.length}/80
                  </span>
                </div>
                <input
                  id="version-name-input"
                  type="text"
                  data-testid="version-name-input"
                  value={saveName}
                  maxLength={80}
                  autoComplete="off"
                  placeholder="e.g. Living room layout with bay window"
                  aria-invalid={Boolean(saveFieldErrors.name)}
                  onChange={(event) => {
                    setSaveName(event.target.value);
                    if (saveFieldErrors.name) {
                      setSaveFieldErrors((previous) => ({ ...previous, name: undefined }));
                    }
                  }}
                  className={`${FP_INPUT} mt-1.5`}
                />
                {saveFieldErrors.name && (
                  <p
                    role="alert"
                    data-testid="version-name-error"
                    className="mt-1.5 text-[0.72rem] font-medium text-terracotta"
                  >
                    {saveFieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="version-description-input" className={FP_LABEL}>
                    Description <span className="font-normal text-taupe">(optional)</span>
                  </label>
                  <span className="font-sans text-[0.66rem] text-taupe">
                    {saveDescription.length}/500
                  </span>
                </div>
                <textarea
                  id="version-description-input"
                  data-testid="version-description-input"
                  value={saveDescription}
                  maxLength={500}
                  rows={2}
                  placeholder="What changed or what should this checkpoint be used for?"
                  aria-invalid={Boolean(saveFieldErrors.description)}
                  onChange={(event) => {
                    setSaveDescription(event.target.value);
                    if (saveFieldErrors.description) {
                      setSaveFieldErrors((previous) => ({
                        ...previous,
                        description: undefined,
                      }));
                    }
                  }}
                  className={`${FP_INPUT} mt-1.5 h-auto min-h-[4.25rem] resize-y py-2 leading-relaxed`}
                />
                {saveFieldErrors.description && (
                  <p
                    role="alert"
                    data-testid="version-description-error"
                    className="mt-1.5 text-[0.72rem] font-medium text-terracotta"
                  >
                    {saveFieldErrors.description}
                  </p>
                )}
              </div>
            </div>

            {saveError && (
              <p
                role="alert"
                data-testid="version-save-error"
                className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta/[0.06] px-3.5 py-2.5 text-[0.78rem] leading-relaxed text-charcoal"
              >
                {saveError}
              </p>
            )}

            {duplicateVersion && (
              <div
                data-testid="version-duplicate"
                className="mt-3 rounded-xl border border-brass/45 bg-brass/[0.1] p-3.5 text-[0.78rem] leading-relaxed text-charcoal"
              >
                <p>
                  This exact floor plan state is already saved as{" "}
                  <strong>
                    v{duplicateVersion.versionNumber} &mdash; {duplicateVersion.name}
                  </strong>
                  . No duplicate snapshot was created.
                </p>
                <button
                  type="button"
                  data-testid="version-duplicate-preview"
                  onClick={() => openPreview(duplicateVersion)}
                  className={`${FP_BTN_OUTLINE} mt-2 h-8 rounded-lg px-3`}
                >
                  <EyeIcon className="h-3.5 w-3.5" />
                  Preview existing version
                </button>
              </div>
            )}

            {saveConflict && (
              <ConflictNotice
                testId="version-save-conflict"
                message={saveError}
                conflict={saveConflict}
                onReloadLatest={onReloadLatest ? reloadLatestAndClose : null}
                onRefresh={() => {
                  setSaveConflict(null);
                  setSaveError("");
                  hasLoadedRef.current = true;
                  setRefreshTick((tick) => tick + 1);
                }}
              />
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                data-testid="version-save-submit"
                disabled={saveBusy}
                className={`${FP_BTN} h-8 rounded-lg px-3.5 disabled:opacity-50`}
              >
                {saveBusy ? "Saving version..." : "Save version"}
              </button>
              <button
                type="button"
                data-testid="version-save-cancel"
                onClick={() => setSaveOpen(false)}
                disabled={saveBusy}
                className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3.5 disabled:opacity-50`}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-taupe" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search version names, descriptions, authors"
              aria-label="Search saved versions"
              data-testid="version-search-input"
              className={`${FP_INPUT} pl-9 pr-9`}
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear version search"
                data-testid="version-search-clear"
                onClick={() => setSearchInput("")}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div
            className="flex shrink-0 items-center gap-0.5 self-start rounded-xl border border-charcoal/8 bg-linen p-1 sm:self-auto"
            role="group"
            aria-label="Filter versions by source"
          >
            {[
              ["all", "All"],
              ["manual", "Manual"],
              ["automatic", "Automatic"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`version-filter-${id}`}
                aria-pressed={sourceFilter === id}
                onClick={() => {
                  setSourceFilter(id);
                  setDeleteTargetId(null);
                  setDeleteError("");
                }}
                className={`h-8 rounded-lg px-3 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
                  sourceFilter === id
                    ? "bg-cream text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.08)]"
                    : "text-taupe hover:text-charcoal"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-sans text-[0.72rem] text-taupe">
          <span data-testid="version-count">
            {loading
              ? "Loading saved versions..."
              : `${total} saved ${total === 1 ? "version" : "versions"}${
                  query ? ` matching “${query}”` : ""
                }`}
            {refreshing ? " · Refreshing..." : ""}
          </span>
          {policy && (
            <span data-testid="version-retention-note">
              Retention: up to {policy.autoRetentionMax} automatic &middot;{" "}
              {policy.retentionMax} total
            </span>
          )}
        </div>

        {deleteError && (
          <div className="mt-3">
            <InlineNote tone="error" testId="version-delete-error">
              {deleteError}
            </InlineNote>
          </div>
        )}

        {loading && versions.length === 0 ? (
          <div
            data-testid="version-history-loading"
            aria-busy="true"
            className="flex flex-col items-center justify-center gap-3 py-14 text-center"
          >
            <span
              className="h-6 w-6 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-taupe">
              Loading version history
            </p>
          </div>
        ) : listError && versions.length === 0 ? (
          <div
            role="alert"
            data-testid="version-history-error"
            className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-terracotta/25 bg-terracotta/[0.05] px-5 py-10 text-center"
          >
            <p className="font-display text-[1.4rem] font-light leading-tight text-charcoal">
              We couldn&rsquo;t load version history.
            </p>
            <p className="max-w-md text-[0.8rem] leading-relaxed text-taupe">{listError}</p>
            <button
              type="button"
              data-testid="version-history-retry"
              onClick={() => {
                hasLoadedRef.current = false;
                setListError("");
                setLoading(true);
                setRefreshTick((tick) => tick + 1);
              }}
              className={`${FP_BTN} h-8 rounded-lg px-3.5`}
            >
              Try again
            </button>
          </div>
        ) : versions.length === 0 ? (
          <div
            data-testid="version-history-empty"
            className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-charcoal/10 bg-ivory/60 px-5 py-11 text-center"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-linen text-taupe">
              <HistoryIcon className="h-5 w-5" />
            </span>
            <h3 className="font-display text-[1.45rem] font-light leading-tight tracking-[-0.02em] text-charcoal">
              {filtered ? "No versions match these filters" : "No versions saved yet"}
            </h3>
            <p className="max-w-md text-[0.8rem] leading-relaxed text-taupe">
              {filtered
                ? "Try a different search term or switch the source filter."
                : canManage
                  ? "Save a named version to keep a restorable checkpoint. Automatic snapshots also appear here as the layout changes."
                  : "The owner or an editor hasn't saved any versions of this floor plan yet."}
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              {filtered && (
                <button
                  type="button"
                  data-testid="version-empty-clear"
                  onClick={clearFilters}
                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3.5`}
                >
                  Clear filters
                </button>
              )}
              {!filtered && canManage && (
                <button
                  type="button"
                  data-testid="version-empty-save"
                  onClick={() => {
                    setSaveOpen(true);
                    setFlash("");
                  }}
                  className={`${FP_BTN} h-8 rounded-lg px-3.5`}
                >
                  Save a version
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {listError && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-terracotta/25 bg-terracotta/[0.05] px-3.5 py-2.5">
                <p role="alert" data-testid="version-history-error" className="text-[0.76rem] text-charcoal">
                  {listError}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    hasLoadedRef.current = true;
                    setListError("");
                    setRefreshing(true);
                    setRefreshTick((tick) => tick + 1);
                  }}
                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                >
                  Retry
                </button>
              </div>
            )}
            <ul className="mt-4 flex flex-col gap-3" data-testid="version-list">
              {versions.map((version) => {
                const isLatest =
                  version.isLatest ??
                  (listMeta?.latestVersionNumber != null &&
                    version.versionNumber === listMeta.latestVersionNumber);
                const canDelete = canManage && !isLatest;
                const deleting = deleteBusyId === version.id;
                const confirming = deleteTargetId === version.id;
                const kindText = kindLabel(version.kind);
                return (
                  <li
                    key={version.id}
                    data-testid={`version-card-${version.versionNumber}`}
                    data-version-id={version.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isLatest
                        ? "border-terracotta/25 bg-ivory/85"
                        : "border-charcoal/10 bg-ivory/55"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            data-testid={`version-number-${version.versionNumber}`}
                            className="inline-flex h-6 items-center rounded-full bg-espresso px-2.5 font-sans text-[0.68rem] font-semibold text-ivory"
                          >
                            v{version.versionNumber}
                          </span>
                          <h3 className="min-w-0 break-words font-display text-[1.14rem] font-normal leading-tight tracking-[-0.01em] text-charcoal">
                            {version.name}
                          </h3>
                          <span
                            data-testid={`version-source-${version.versionNumber}`}
                            className={`inline-flex h-6 items-center rounded-full border px-2 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.07em] ${sourceBadgeClass(
                              version.source,
                            )}`}
                          >
                            {sourceLabel(version.source)}
                          </span>
                          {version.source === "automatic" && kindText && (
                            <span className="inline-flex h-6 items-center rounded-full border border-charcoal/12 bg-linen px-2 font-sans text-[0.62rem] font-semibold text-taupe">
                              {kindText}
                            </span>
                          )}
                          {isLatest && (
                            <span
                              data-testid={`version-latest-${version.versionNumber}`}
                              className="inline-flex h-6 items-center rounded-full border border-terracotta/30 bg-terracotta/10 px-2 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.07em] text-terracotta"
                            >
                              Latest
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 font-sans text-[0.74rem] leading-relaxed text-taupe">
                          by{" "}
                          <span className="font-semibold text-charcoal">
                            {version.createdBy?.name || "Unknown"}
                          </span>
                          {version.createdBy?.role
                            ? ` · ${roleLabel(version.createdBy.role)}`
                            : ""}{" "}
                          &middot; {formatDateTime(version.createdAt)} &middot; revision{" "}
                          {version.revision ?? 0}
                        </p>
                        {version.description && (
                          <p className="mt-2 break-words text-[0.8rem] leading-relaxed text-charcoal/80">
                            {version.description}
                          </p>
                        )}
                        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-[0.72rem] text-taupe">
                          <span>{version.summary?.roomCount ?? 0} rooms</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{version.summary?.itemCount ?? 0} objects</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{version.summary?.connectionCount ?? 0} openings</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>{formatArea(version.summary?.totalAreaSqm ?? 0)}</span>
                          <span aria-hidden="true">&middot;</span>
                          <span>
                            Estimate{" "}
                            {formatMoney(
                              version.summary?.estimatedTotal ?? 0,
                              version.summary?.currency ?? "INR",
                            )}
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`version-preview-${version.id}`}
                          onClick={() => openPreview(version)}
                          className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                        >
                          <EyeIcon className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                        {canDelete && !confirming && (
                          <button
                            type="button"
                            data-testid={`version-delete-${version.id}`}
                            aria-label={`Delete version ${version.versionNumber}`}
                            title="Delete this version"
                            onClick={() => {
                              setDeleteTargetId(version.id);
                              setDeleteError("");
                            }}
                            disabled={deleting}
                            className={`${FP_BTN_DANGER} h-8 w-8 px-0`}
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {confirming && (
                      <div
                        data-testid={`version-delete-confirm-${version.id}`}
                        className="mt-3 flex flex-col gap-2.5 rounded-xl border border-terracotta/25 bg-terracotta/[0.06] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p className="text-[0.78rem] leading-snug text-charcoal">
                          Delete{" "}
                          <strong>
                            v{version.versionNumber} &mdash; {version.name}
                          </strong>
                          ? This history snapshot can&rsquo;t be recovered.
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            data-testid={`version-delete-cancel-${version.id}`}
                            onClick={() => setDeleteTargetId(null)}
                            disabled={deleting}
                            className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3 disabled:opacity-50`}
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            data-testid={`version-delete-confirm-button-${version.id}`}
                            onClick={() => handleDelete(version)}
                            disabled={deleting}
                            className={`${FP_BTN} h-8 rounded-lg border-terracotta bg-terracotta px-3 hover:border-espresso hover:bg-espresso disabled:opacity-50`}
                          >
                            {deleting ? "Deleting..." : "Delete version"}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {hasMore && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  data-testid="version-load-more"
                  onClick={() => loadPage(page + 1, { append: true })}
                  disabled={loadingMore || refreshing}
                  className={`${FP_BTN_OUTLINE} h-9 rounded-lg px-4 disabled:opacity-50`}
                >
                  {loadingMore ? "Loading older versions..." : "Load older versions"}
                </button>
              </div>
            )}
          </>
        )}

        {!canManage && !loading && (
          <div className="mt-4">
            <InlineNote tone="info" testId="version-viewer-note">
              {accessRole === "viewer"
                ? "Viewer access: you can preview saved versions. Saving, restoring and deleting versions requires Owner or Editor access."
                : "You can preview saved versions. Saving, restoring and deleting versions requires Owner or Editor access."}
            </InlineNote>
          </div>
        )}
      </div>
    );
  };

  const renderPreview = () => {
    const version = activeVersion;
    if (!version) {
      return (
        <div className="p-6 sm:p-7">
          <button
            type="button"
            data-testid="version-preview-back"
            onClick={closePreview}
            className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Back to history
          </button>
          <p className="mt-4 text-sm text-taupe">This version is no longer available.</p>
        </div>
      );
    }

    const rooms = hydratedPreview?.rooms ?? [];
    const materialsById = new Map(
      (hydratedPreview?.pricing?.materials ?? []).map((material) => [material.id, material]),
    );
    const unit = hydratedPreview?.unit ?? "m";
    const areaUnit = unit === "ft" ? "sq ft" : "m²";
    const kindText = kindLabel(version.kind);
    const isLoadingPreview = previewLoading && !preview;

    return (
      <div className="p-5 sm:p-7" data-testid="version-preview-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="version-preview-back"
            onClick={closePreview}
            className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Back to history
          </button>
          {previewLoading && preview && (
            <span className="font-sans text-[0.72rem] text-taupe">Refreshing preview...</span>
          )}
        </div>

        <div
          data-testid="version-preview-banner"
          className="mt-4 rounded-2xl border border-brass/45 bg-brass/[0.1] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-espresso px-2.5 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-ivory">
              <HistoryIcon className="h-3 w-3" />
              Historical preview
            </span>
            <span
              data-testid="version-preview-number"
              className="inline-flex h-6 items-center rounded-full border border-charcoal/15 bg-cream px-2.5 font-sans text-[0.66rem] font-semibold text-charcoal"
            >
              v{version.versionNumber}
            </span>
            <span
              data-testid="version-preview-source"
              className={`inline-flex h-6 items-center rounded-full border px-2.5 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.07em] ${sourceBadgeClass(
                version.source,
              )}`}
            >
              {sourceLabel(version.source)}
            </span>
            {version.source === "automatic" && kindText && (
              <span className="inline-flex h-6 items-center rounded-full border border-charcoal/12 bg-cream px-2.5 font-sans text-[0.64rem] font-semibold text-taupe">
                {kindText}
              </span>
            )}
            {preview && (
              <span
                data-testid="version-preview-match"
                className={`inline-flex h-6 items-center rounded-full border px-2.5 font-sans text-[0.62rem] font-semibold ${
                  previewMatchesCurrent
                    ? "border-olive/35 bg-olive/10 text-[#55603f]"
                    : "border-charcoal/15 bg-cream text-taupe"
                }`}
              >
                {previewMatchesCurrent ? "Matches current plan" : "Differs from current plan"}
              </span>
            )}
            <span className="inline-flex h-6 items-center rounded-full border border-charcoal/15 bg-cream px-2.5 font-sans text-[0.62rem] font-semibold text-taupe">
              Read-only
            </span>
          </div>
          <h3 className="mt-3 break-words font-display text-[1.55rem] font-light leading-tight tracking-[-0.02em] text-charcoal">
            {version.name}
          </h3>
          {version.description && (
            <p className="mt-1.5 break-words text-[0.84rem] leading-relaxed text-charcoal/80">
              {version.description}
            </p>
          )}
          <p className="mt-2.5 text-[0.76rem] leading-relaxed text-taupe">
            Saved by{" "}
            <span className="font-semibold text-charcoal">
              {version.createdBy?.name || "Unknown"}
            </span>
            {version.createdBy?.role ? ` (${roleLabel(version.createdBy.role)})` : ""} &middot;{" "}
            {formatDateTime(version.createdAt)} &middot; revision {version.revision ?? 0}. This is
            a saved snapshot &mdash; previewing it doesn&rsquo;t change the active floor plan.
          </p>
        </div>

        {isLoadingPreview ? (
          <div
            data-testid="version-preview-loading"
            aria-busy="true"
            className="flex flex-col items-center justify-center gap-3 py-14 text-center"
          >
            <span
              className="h-6 w-6 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-taupe">
              Loading historical preview
            </p>
          </div>
        ) : previewError && !preview ? (
          <div
            role="alert"
            data-testid="version-preview-error"
            className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-terracotta/25 bg-terracotta/[0.05] px-5 py-10 text-center"
          >
            <p className="font-display text-[1.4rem] font-light leading-tight text-charcoal">
              We couldn&rsquo;t preview this version.
            </p>
            <p className="max-w-md text-[0.8rem] leading-relaxed text-taupe">{previewError}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                data-testid="version-preview-retry"
                onClick={() => setPreviewTick((tick) => tick + 1)}
                className={`${FP_BTN} h-8 rounded-lg px-3.5`}
              >
                Try again
              </button>
              <button
                type="button"
                onClick={closePreview}
                className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3.5`}
              >
                Back to history
              </button>
            </div>
          </div>
        ) : preview && hydratedPreview ? (
          <>
            {previewError && (
              <div className="mt-3">
                <InlineNote tone="error" testId="version-preview-error">
                  {previewError}
                </InlineNote>
              </div>
            )}

            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-4">
                <section className="rounded-2xl border border-charcoal/10 bg-ivory/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                        Historical layout
                      </p>
                      <h4 className="mt-0.5 font-display text-[1.22rem] font-normal leading-tight text-charcoal">
                        {previewFloorPlan?.name || floorPlanName}
                      </h4>
                    </div>
                    <span className="rounded-full border border-charcoal/12 bg-cream px-2.5 py-1 font-sans text-[0.68rem] font-medium text-taupe">
                      {formatNumber(previewFloorPlan?.width ?? 0, 2)} &times;{" "}
                      {formatNumber(previewFloorPlan?.length ?? 0, 2)} {unit}
                    </span>
                  </div>
                  <div
                    className="version-preview-canvas floor-canvas relative mt-3 h-[17rem] overflow-hidden rounded-xl border border-charcoal/10 bg-[#e9e0d2] sm:h-[22rem]"
                    data-testid="version-preview-canvas"
                  >
                    <FloorCanvas
                      key={`preview:${version.id}`}
                      plan={hydratedPreview}
                      readOnly
                      tool="select"
                      snapEnabled={false}
                    />
                  </div>
                  <p className="mt-2 text-[0.72rem] leading-relaxed text-taupe">
                    Read-only archive view of the saved room geometry, doors, windows, furniture
                    and custom model placements.
                  </p>
                </section>

                <section className="rounded-2xl border border-charcoal/10 bg-ivory/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                        Design details
                      </p>
                      <h4 className="mt-0.5 font-display text-[1.22rem] font-normal leading-tight text-charcoal">
                        Rooms &amp; finishes
                      </h4>
                    </div>
                    <span className="font-sans text-[0.7rem] text-taupe">
                      {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
                    </span>
                  </div>
                  {rooms.length === 0 ? (
                    <p className="mt-3 text-[0.8rem] text-taupe">
                      This version doesn&rsquo;t contain any rooms.
                    </p>
                  ) : (
                    <ul className="mt-3 flex flex-col gap-2" data-testid="version-preview-rooms">
                      {rooms.map((room) => {
                        const items = room.items ?? [];
                        const customItems = items.filter((item) => item.kind === "custom");
                        const missingModels = customItems.filter(
                          (item) => item.modelAvailable === false,
                        ).length;
                        const flooring = materialsById.get(room.flooringMaterialId);
                        const walls = materialsById.get(room.wallMaterialId);
                        const ceilings = materialsById.get(room.ceilingMaterialId);
                        const areaValue = Number.isFinite(room.area)
                          ? `${formatNumber(room.area, 2)} ${areaUnit}`
                          : formatArea(0);
                        return (
                          <li
                            key={room.id}
                            data-testid={`version-preview-room-${room.id}`}
                            className="rounded-xl border border-charcoal/8 bg-cream px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                              <p className="min-w-0 break-words text-[0.82rem] font-semibold text-charcoal">
                                {room.name}
                                <span className="ms-2 font-sans text-[0.68rem] font-medium text-taupe">
                                  {ROOM_TYPE_LABELS[room.type] ?? room.type}
                                </span>
                              </p>
                              <span className="font-sans text-[0.72rem] text-taupe">
                                {areaValue} &middot; {items.length}{" "}
                                {items.length === 1 ? "object" : "objects"}
                              </span>
                            </div>
                            <p className="mt-1 font-sans text-[0.7rem] leading-relaxed text-taupe">
                              Floor: {flooring?.name ?? "Default"} &middot; Walls:{" "}
                              {walls?.name ?? "Default"} &middot; Ceiling:{" "}
                              {ceilings?.name ?? "Default"}
                            </p>
                            {missingModels > 0 && (
                              <p className="mt-1 font-sans text-[0.7rem] font-medium text-terracotta">
                                {missingModels} custom{" "}
                                {missingModels === 1 ? "model is" : "models are"} no longer
                                available &mdash; restored as{" "}
                                {missingModels === 1 ? "a placeholder" : "placeholders"}.
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>

              <div className="flex min-w-0 flex-col gap-4">
                <section className="rounded-2xl border border-charcoal/10 bg-ivory/70 p-4">
                  <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                    Snapshot summary
                  </p>
                  <h4 className="mt-0.5 font-display text-[1.22rem] font-normal leading-tight text-charcoal">
                    Historical details
                  </h4>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <SummaryStat
                      label="Rooms"
                      value={activeSummary?.roomCount ?? rooms.length}
                      testId="version-preview-stat-rooms"
                    />
                    <SummaryStat
                      label="Objects"
                      value={activeSummary?.itemCount ?? 0}
                      testId="version-preview-stat-items"
                    />
                    <SummaryStat
                      label="Openings"
                      value={activeSummary?.connectionCount ?? 0}
                      testId="version-preview-stat-openings"
                    />
                    <SummaryStat
                      label="Area"
                      value={formatArea(activeSummary?.totalAreaSqm ?? previewEstimate?.totalAreaSqm ?? 0)}
                      testId="version-preview-stat-area"
                    />
                  </div>
                  <div className="mt-2 rounded-2xl border border-terracotta/20 bg-terracotta/[0.06] p-3.5">
                    <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-terracotta">
                      Historical cost estimate
                    </p>
                    <p
                      data-testid="version-preview-estimate"
                      className="mt-1 font-display text-[1.7rem] font-normal leading-tight tracking-[-0.02em] text-charcoal"
                    >
                      {formatMoney(previewTotal, previewCurrency)}
                    </p>
                    <p className="mt-1 font-sans text-[0.72rem] leading-relaxed text-taupe">
                      Budget: {formatMoney(previewBudget, previewCurrency)} &middot; Calculated from
                      this version&rsquo;s saved rates, finishes and budget settings.
                    </p>
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 font-sans text-[0.74rem]">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-taupe">Version</dt>
                      <dd className="text-right font-medium text-charcoal">
                        v{version.versionNumber}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-taupe">Source</dt>
                      <dd className="text-right font-medium text-charcoal">
                        {sourceLabel(version.source)}
                        {version.source === "automatic" && kindText ? ` · ${kindText}` : ""}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-taupe">Saved by</dt>
                      <dd className="text-right font-medium text-charcoal">
                        {version.createdBy?.name || "Unknown"}
                        {version.createdBy?.role ? ` · ${roleLabel(version.createdBy.role)}` : ""}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-taupe">Saved at</dt>
                      <dd className="text-right font-medium text-charcoal">
                        {formatDateTime(version.createdAt)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-taupe">Plan revision</dt>
                      <dd className="text-right font-medium text-charcoal">
                        r{version.revision ?? 0}
                      </dd>
                    </div>
                  </dl>
                </section>

                {preview.unavailableCustomModels > 0 && (
                  <InlineNote tone="warning" testId="version-preview-missing-models">
                    {preview.unavailableCustomModels} custom model{" "}
                    {preview.unavailableCustomModels === 1 ? "reference is" : "references are"} no
                    longer available in storage. The references stay in the snapshot and will
                    restore as placeholders.
                  </InlineNote>
                )}

                {canManage ? (
                  <section
                    className="rounded-2xl border border-charcoal/10 bg-ivory/70 p-4"
                    data-testid="version-restore-panel"
                  >
                    <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                      Restore
                    </p>
                    <h4 className="mt-0.5 font-display text-[1.22rem] font-normal leading-tight text-charcoal">
                      Restore this version
                    </h4>
                    <p className="mt-2 text-[0.78rem] leading-relaxed text-taupe">
                      Restoring replaces the active floor plan with this snapshot and creates a new
                      revision. A recovery snapshot of the current state is saved first, so nothing
                      is lost.
                    </p>
                    {!confirmRestore ? (
                      <button
                        type="button"
                        data-testid="version-restore-open"
                        onClick={() => {
                          setConfirmRestore(true);
                          setRestoreError(null);
                        }}
                        className={`${FP_BTN} mt-3 w-full`}
                      >
                        Restore version {version.versionNumber}
                      </button>
                    ) : (
                      <div
                        data-testid="version-restore-confirm"
                        className="mt-3 rounded-xl border border-terracotta/30 bg-terracotta/[0.05] p-3.5"
                      >
                        <p className="text-[0.8rem] font-semibold text-charcoal">
                          Confirm restoring v{version.versionNumber} &ldquo;{version.name}&rdquo;?
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-[0.74rem] leading-relaxed text-charcoal/80">
                          <li>The current floor plan state is saved as a recovery version first.</li>
                          <li>
                            Rooms, furniture, architecture, finishes, pricing and budgets from this
                            snapshot replace the active plan.
                          </li>
                          <li>
                            History is preserved and a new revision is broadcast to everyone
                            viewing this floor plan.
                          </li>
                          {hasUnsavedDraft && (
                            <li className="font-semibold text-terracotta">
                              You have unsaved edits on this page. They will be discarded after the
                              restore completes.
                            </li>
                          )}
                        </ul>
                        {restoreError && (
                          <div
                            role="alert"
                            data-testid="version-restore-error"
                            className="mt-3 rounded-xl border border-terracotta/30 bg-cream px-3 py-2.5 text-[0.76rem] leading-relaxed text-charcoal"
                          >
                            <p className="font-semibold">
                              {restoreError.code === "REVISION_CONFLICT"
                                ? "Restore blocked — newer changes exist"
                                : "Restore failed"}
                            </p>
                            <p className="mt-1">{restoreError.message}</p>
                            {restoreError.conflict && (
                              <p className="mt-1 text-taupe">
                                Latest server revision: r
                                {restoreError.conflict.currentRevision ?? "?"}
                                {restoreError.conflict.updatedBy?.name
                                  ? ` · updated by ${restoreError.conflict.updatedBy.name}`
                                  : ""}
                                .
                              </p>
                            )}
                            {restoreError.code === "REVISION_CONFLICT" && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  data-testid="version-restore-reload-latest"
                                  onClick={reloadLatestAndClose}
                                  className={`${FP_BTN} h-8 rounded-lg px-3`}
                                >
                                  Reload latest floor plan
                                </button>
                                <button
                                  type="button"
                                  data-testid="version-restore-refresh"
                                  onClick={() => {
                                    setRestoreError(null);
                                    setPreviewTick((tick) => tick + 1);
                                  }}
                                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                                >
                                  Refresh history
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <button
                            type="button"
                            data-testid="version-restore-confirm-button"
                            onClick={handleRestore}
                            disabled={restoreBusy}
                            className={`${FP_BTN} flex-1 disabled:opacity-50`}
                          >
                            {restoreBusy ? "Restoring..." : "Confirm restore"}
                          </button>
                          <button
                            type="button"
                            data-testid="version-restore-cancel"
                            onClick={() => {
                              setConfirmRestore(false);
                              setRestoreError(null);
                            }}
                            disabled={restoreBusy}
                            className={`${FP_BTN_OUTLINE} flex-1 disabled:opacity-50`}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                ) : (
                  <InlineNote tone="info" testId="version-preview-viewer-note">
                    {accessRole === "viewer"
                      ? "Viewer access: you can preview saved versions. Restoring requires Owner or Editor access."
                      : "You can preview saved versions. Restoring requires Owner or Editor access."}
                  </InlineNote>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="mt-4">
            <InlineNote tone="info">No preview data is available for this version.</InlineNote>
          </div>
        )}
      </div>
    );
  };

  return (
    <Dialog
      onClose={handleClose}
      disableClose={busy}
      labelledBy="version-history-title"
      dialogClassName="w-[calc(100%-1rem)] max-w-5xl sm:w-[calc(100%-2rem)]"
      bodyClassName="relative p-0"
    >
      <div data-testid="version-history-dialog" className="flex flex-col">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-charcoal/10 bg-cream px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0">
            <p className="font-sans text-[0.64rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Version history
            </p>
            <h2
              id="version-history-title"
              className="mt-1 break-words font-display text-[1.55rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal sm:text-[1.9rem]"
            >
              {floorPlanName || "Floor plan"}
            </h2>
            <p className="mt-1.5 text-[0.78rem] leading-relaxed text-taupe">
              Preview saved snapshots, save named versions and restore safely.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!previewVersionId && canManage && (
              <button
                type="button"
                data-testid="open-save-version-form"
                aria-expanded={saveOpen}
                onClick={() => {
                  setSaveOpen((open) => !open);
                  setSaveError("");
                  setSaveFieldErrors({});
                  setDuplicateVersion(null);
                  setSaveConflict(null);
                  setFlash("");
                }}
                className={`${FP_BTN} h-8 rounded-lg px-3`}
              >
                <HistoryIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Save version</span>
                <span className="sm:hidden">Save</span>
              </button>
            )}
            <button
              type="button"
              data-testid="close-version-history"
              aria-label="Close version history"
              onClick={handleClose}
              disabled={busy}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-parchment hover:text-charcoal disabled:opacity-40"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </header>
        {previewVersionId ? renderPreview() : renderList()}
      </div>
    </Dialog>
  );
}
