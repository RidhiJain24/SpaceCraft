import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FURNITURE_BY_ID } from "../editor/furnitureCatalog";
import { floorPlansApi } from "../lib/api";
import {
  COST_CATEGORIES,
  COST_CATEGORY_LABELS,
  formatArea,
  formatMoney,
  formatNumber,
} from "./constants";
import {
  buildPlanPayload,
  rectContainedInPolygon,
  validateLocalPlan,
} from "./geometry";
import {
  FP_BTN,
  FP_BTN_OUTLINE,
  FP_INPUT,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
  NumberField,
  PanelHeading,
  SubHeading,
} from "./ui";

const ESTIMATE_DEBOUNCE_MS = 220;
const CATEGORY_ROWS = COST_CATEGORIES.filter((category) => category !== "miscellaneous");

function roomBudgetState(amount, total) {
  const isSet = typeof amount === "number" && Number.isFinite(amount) && amount > 0;
  return {
    isSet,
    isOver: isSet && total > amount + 0.005,
    remaining: isSet ? amount - total : null,
  };
}

export default function CostPlanner({
  plan,
  canEdit = true,
  selectedRoomId = null,
  onCommitPlan,
  onNotice,
}) {
  const rooms = plan.rooms ?? [];
  const [scope, setScope] = useState("floor");
  const [roomId, setRoomId] = useState(() => {
    const initial = rooms.find((room) => room.id === selectedRoomId);
    return initial?.id ?? rooms[0]?.id ?? "";
  });
  const [estimate, setEstimate] = useState(plan.estimate ?? null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invalidMessage, setInvalidMessage] = useState("");
  const [retryToken, setRetryToken] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(null);
  const seqRef = useRef(0);
  const abortRef = useRef(null);
  const prevSelectedRoomRef = useRef(selectedRoomId);

  const validation = useMemo(() => validateLocalPlan(plan), [plan]);
  const payload = useMemo(() => {
    if (!validation.valid) return null;
    try {
      return buildPlanPayload(plan);
    } catch {
      return null;
    }
  }, [plan, validation.valid]);
  const payloadKey = useMemo(() => (payload ? JSON.stringify(payload) : ""), [payload]);

  // Keep the room picker aligned with the plan and the room selected on the
  // canvas without overriding a manual pick from the dropdown.
  useEffect(() => {
    if (rooms.length === 0) {
      if (roomId) setRoomId("");
      return;
    }
    if (!rooms.some((room) => room.id === roomId)) {
      const fallback =
        rooms.find((room) => room.id === selectedRoomId)?.id ?? rooms[0].id;
      setRoomId(fallback);
    }
  }, [rooms, roomId, selectedRoomId]);

  useEffect(() => {
    const previous = prevSelectedRoomRef.current;
    prevSelectedRoomRef.current = selectedRoomId ?? null;
    if (
      scope === "room" &&
      selectedRoomId &&
      selectedRoomId !== previous &&
      rooms.some((room) => room.id === selectedRoomId)
    ) {
      setRoomId(selectedRoomId);
    }
  }, [rooms, scope, selectedRoomId]);

  // Recalculate through the authoritative server estimate whenever the
  // pricing, geometry or budget inputs change.
  useEffect(() => {
    abortRef.current?.abort();
    const runToken = ++seqRef.current;
    if (!payload) {
      setInvalidMessage(
        validation.errors[0]?.message ||
          "This floor plan needs a fix before it can be estimated.",
      );
      setEstimate(null);
      setError("");
      setLoading(false);
      return undefined;
    }
    setInvalidMessage("");
    if ((payload.rooms?.length ?? 0) === 0) {
      setEstimate(null);
      setError("");
      setLoading(false);
      return undefined;
    }
    let controller = null;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      controller = new AbortController();
      abortRef.current = controller;
      try {
        const data = await floorPlansApi.estimate(payload, {
          signal: controller.signal,
        });
        if (runToken !== seqRef.current) return;
        setEstimate(data?.estimate ?? null);
        setError("");
        setLoading(false);
        setUpdatedAt(Date.now());
      } catch (requestError) {
        if (runToken !== seqRef.current) return;
        setError(
          requestError?.message ||
            "We couldn't calculate the estimate just now. Please try again.",
        );
        setLoading(false);
      }
    }, ESTIMATE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller?.abort();
      if (seqRef.current === runToken) seqRef.current += 1;
    };
    // The serialized payload key captures every input that affects cost.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payloadKey, retryToken]);

  const currency = estimate?.currency ?? plan.pricing?.currency ?? "INR";
  const roomEstimates = estimate?.roomEstimates ?? [];
  const usingRoom = scope === "room";
  const activeRoomEstimate = usingRoom
    ? roomEstimates.find((entry) => entry.roomId === roomId) ?? null
    : null;
  const scopeEstimate = usingRoom ? activeRoomEstimate : estimate;
  const scopeTotal = scopeEstimate?.total ?? 0;
  const categories = scopeEstimate?.categories ?? {};
  const roomBudgetAmount = plan.budget?.roomBudgets?.[roomId] ?? 0;
  const totalBudgetAmount = plan.budget?.total ?? 0;
  const currentBudgetAmount = usingRoom ? roomBudgetAmount : totalBudgetAmount;
  const budgetState = roomBudgetState(currentBudgetAmount, scopeTotal);
  const visibleAlternatives = useMemo(() => {
    const all = estimate?.alternatives ?? [];
    return usingRoom ? all.filter((entry) => entry.roomId === roomId) : all;
  }, [estimate, roomId, usingRoom]);
  const unpricedCustomModels = useMemo(() => {
    const unitRates = plan.pricing?.unitRates ?? {};
    const names = new Map();
    for (const room of rooms) {
      for (const item of room.items ?? []) {
        if (item.kind !== "custom") continue;
        const key = `custom:${item.modelId}`;
        if (Object.hasOwn(unitRates, key)) continue;
        if (!names.has(key)) names.set(key, item.label || "Custom model");
      }
    }
    return [...names.values()];
  }, [rooms, plan.pricing?.unitRates]);

  const handleTotalBudget = (value) => {
    const nextBudget = {
      total: value,
      roomBudgets: { ...(plan.budget?.roomBudgets ?? {}) },
    };
    return onCommitPlan({ ...plan, budget: nextBudget });
  };

  const handleRoomBudget = (value) => {
    if (!roomId) return false;
    const roomBudgets = { ...(plan.budget?.roomBudgets ?? {}) };
    // Keep an explicit zero so the server deep-merge clears this room while
    // preserving other room budgets.
    roomBudgets[roomId] = value > 0 ? value : 0;
    return onCommitPlan({
      ...plan,
      budget: { total: plan.budget?.total ?? 0, roomBudgets },
    });
  };

  const handleApplyAlternative = useCallback(
    (alternative) => {
      if (!alternative) return;
      if (alternative.kind === "flooring") {
        const room = (plan.rooms ?? []).find((entry) => entry.id === alternative.roomId);
        const material = (plan.pricing?.materials ?? []).find(
          (entry) =>
            entry.id === alternative.alternativeId && entry.category === "flooring",
        );
        if (!room || !material) {
          onNotice?.("That finish is no longer available. Pick another option.");
          return;
        }
        const candidate = {
          ...plan,
          rooms: (plan.rooms ?? []).map((entry) =>
            entry.id === room.id
              ? { ...entry, flooringMaterialId: material.id }
              : entry,
          ),
        };
        if (onCommitPlan(candidate)) {
          onNotice?.(`Flooring in ${room.name} switched to ${material.name}.`);
        }
        return;
      }
      if (alternative.kind === "item") {
        const room = (plan.rooms ?? []).find((entry) => entry.id === alternative.roomId);
        const item = room?.items?.find((entry) => entry.id === alternative.itemId);
        const replacement = FURNITURE_BY_ID[alternative.replacementType];
        if (
          !room ||
          !item ||
          item.kind !== "builtin" ||
          !replacement ||
          replacement.kind !== "furniture"
        ) {
          onNotice?.("That object is no longer available to replace. Pick another option.");
          return;
        }
        const contained = rectContainedInPolygon(
          item.x,
          item.y,
          item.width,
          item.height,
          item.rotation ?? 0,
          room.polygon,
        );
        if (!contained) {
          onNotice?.("The replacement wouldn't fit inside this room.");
          return;
        }
        const nextItem = {
          ...item,
          type: alternative.replacementType,
          properties: {
            ...(item.properties ?? {}),
            finish: item.properties?.finish ?? replacement.defaultFinish,
          },
        };
        const candidate = {
          ...plan,
          rooms: (plan.rooms ?? []).map((entry) =>
            entry.id === room.id
              ? {
                  ...entry,
                  items: (entry.items ?? []).map((existing) =>
                    existing.id === item.id ? nextItem : existing,
                  ),
                }
              : entry,
          ),
        };
        if (onCommitPlan(candidate)) {
          onNotice?.(
            `${alternative.currentLabel || "Object"} replaced with ${replacement.name} in ${room.name}.`,
          );
        }
      }
    },
    [onCommitPlan, onNotice, plan],
  );

  const showEmpty = rooms.length === 0;
  const showLoading = !showEmpty && !invalidMessage && !estimate && loading;
  const showError = !showEmpty && !invalidMessage && !estimate && !loading && error;
  const updating = loading && Boolean(estimate);

  return (
    <div
      className="flex flex-col gap-5"
      data-testid="cost-planner"
      data-can-edit={canEdit ? "true" : "false"}
    >
      <PanelHeading
        eyebrow="Cost planner"
        title={usingRoom ? "Room estimate" : "Whole-floor budget"}
        action={
          updating ? (
            <span
              className="inline-flex shrink-0 items-center gap-1.5 font-sans text-[0.68rem] font-semibold text-taupe"
              data-testid="cost-updating"
            >
              <span
                className="h-3 w-3 animate-spin rounded-full border border-charcoal/20 border-t-terracotta"
                aria-hidden="true"
              />
              Updating
            </span>
          ) : null
        }
      />

      {!canEdit && (
        <InlineNote testId="cost-view-only-note">
          View only — estimates, budgets and alternatives are read-only with your current access.
        </InlineNote>
      )}

      <div
        className="grid grid-cols-2 gap-1 rounded-xl border border-charcoal/8 bg-linen p-1"
        role="group"
        aria-label="Estimate scope"
      >
        <button
          type="button"
          data-testid="cost-scope-floor"
          aria-pressed={!usingRoom}
          onClick={() => setScope("floor")}
          className={`h-9 rounded-lg px-3 font-sans text-[0.78rem] font-semibold transition-all duration-200 ${
            !usingRoom
              ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
              : "text-taupe hover:bg-cream/70 hover:text-charcoal"
          }`}
        >
          Whole floor
        </button>
        <button
          type="button"
          data-testid="cost-scope-room"
          aria-pressed={usingRoom}
          disabled={rooms.length === 0}
          onClick={() => setScope("room")}
          className={`h-9 rounded-lg px-3 font-sans text-[0.78rem] font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
            usingRoom
              ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
              : "text-taupe hover:bg-cream/70 hover:text-charcoal"
          }`}
        >
          Single room
        </button>
      </div>

      {usingRoom && rooms.length > 0 && (
        <label className="block" htmlFor="cost-room-select">
          <span className={FP_LABEL}>Room to estimate</span>
          <select
            id="cost-room-select"
            data-testid="cost-room-select"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            className={`${FP_SELECT} mt-1.5`}
          >
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {showEmpty ? (
        <div
          className="rounded-2xl border border-dashed border-charcoal/20 bg-linen/60 p-5"
          data-testid="cost-empty"
        >
          <p className="font-display text-[1.35rem] font-light leading-tight tracking-[-0.02em] text-charcoal">
            No rooms to estimate yet.
          </p>
          <p className="mt-2 text-[0.8rem] leading-relaxed text-taupe">
            Add a room on the floor plan, choose its finishes and place furniture. The cost
            breakdown, budget checks and lower-cost alternatives appear here automatically.
          </p>
        </div>
      ) : invalidMessage ? (
        <InlineNote tone="error" testId="cost-invalid">
          {invalidMessage}
        </InlineNote>
      ) : showLoading ? (
        <div
          className="space-y-2.5 rounded-2xl border border-charcoal/8 bg-linen/50 p-4"
          aria-busy="true"
          data-testid="cost-loading"
        >
          <div className="h-20 animate-pulse rounded-xl border border-charcoal/10 bg-cream" />
          <div className="h-9 w-2/3 animate-pulse rounded-lg bg-cream" />
          <div className="h-32 animate-pulse rounded-xl bg-cream" />
          <p className="pt-1 font-sans text-[0.76rem] font-medium text-taupe">
            Calculating estimate
          </p>
        </div>
      ) : showError ? (
        <div
          className="rounded-2xl border border-terracotta/30 bg-terracotta/[0.05] p-4"
          role="alert"
          data-testid="cost-error"
        >
          <p className="text-[0.78rem] leading-relaxed text-charcoal">{error}</p>
          <button
            type="button"
            data-testid="cost-retry"
            className={`${FP_BTN_OUTLINE} mt-3 h-8`}
            onClick={() => setRetryToken((token) => token + 1)}
          >
            Try again
          </button>
        </div>
      ) : estimate ? (
        <>
          {error && (
            <div data-testid="cost-error">
              <InlineNote tone="error">
                {error} Showing the last calculated figures until the refresh succeeds.{" "}
                <button
                  type="button"
                  className="font-semibold underline underline-offset-2"
                  onClick={() => setRetryToken((token) => token + 1)}
                >
                  Retry
                </button>
              </InlineNote>
            </div>
          )}

          {!scopeEstimate ? (
            <div
              className="rounded-2xl border border-dashed border-charcoal/20 bg-linen/60 p-5"
              data-testid="cost-room-unavailable"
            >
              <p className="font-display text-[1.3rem] leading-tight text-charcoal">
                Choose a room to estimate.
              </p>
              <p className="mt-2 text-[0.8rem] leading-relaxed text-taupe">
                Pick a room above or select one on the plan.
              </p>
            </div>
          ) : (
            <>
              <div
                className="rounded-2xl border border-charcoal/8 bg-linen/70 p-4"
                data-testid="cost-summary"
                data-scope={usingRoom ? "room" : "floor"}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={FP_LABEL}>
                      {usingRoom ? "Room total" : "Whole-floor total"}
                    </p>
                    <p className="mt-1.5 break-words font-display text-[1.35rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
                      {usingRoom ? activeRoomEstimate.roomName : plan.name}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-charcoal/10 bg-cream px-2.5 py-1 font-sans text-[0.7rem] font-semibold text-taupe">
                    {currency}
                  </span>
                </div>
                <p
                  className="mt-4 break-words font-display text-[clamp(1.9rem,4vw,2.5rem)] font-light leading-none tracking-[-0.03em] text-charcoal"
                  data-testid="cost-total"
                >
                  {formatMoney(scopeTotal, currency)}
                </p>
                <p className="mt-2 font-sans text-[0.76rem] font-medium text-taupe">
                  {updating
                    ? "Recalculating\u2026"
                    : updatedAt
                      ? "Estimated from current plan"
                      : "Estimated total"}
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-charcoal/10 pt-3.5 sm:grid-cols-4">
                  <div>
                    <dt className={FP_LABEL}>Floor area</dt>
                    <dd
                      className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal"
                      data-testid="cost-area"
                    >
                      {formatArea(
                        usingRoom ? activeRoomEstimate.areaSqm : estimate.totalAreaSqm,
                      )}
                    </dd>
                  </div>
                  {usingRoom ? (
                    <>
                      <div>
                        <dt className={FP_LABEL}>Wall perimeter</dt>
                        <dd
                          className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal"
                          data-testid="cost-perimeter"
                        >
                          {formatNumber(activeRoomEstimate.perimeterM, 2)} m
                        </dd>
                      </div>
                      <div>
                        <dt className={FP_LABEL}>Wall area</dt>
                        <dd
                          className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal"
                          data-testid="cost-wall-area"
                        >
                          {formatArea(activeRoomEstimate.wallAreaSqm)}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <dt className={FP_LABEL}>Rooms</dt>
                        <dd className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal">
                          {estimate.roomEstimates?.length ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className={FP_LABEL}>Openings</dt>
                        <dd className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal">
                          {(plan.connections ?? []).length}
                        </dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt className={FP_LABEL}>Objects</dt>
                    <dd
                      className="mt-1 font-sans text-[0.82rem] font-medium text-charcoal"
                      data-testid="cost-item-count"
                    >
                      {usingRoom
                        ? activeRoomEstimate.itemCount
                        : (estimate.roomEstimates ?? []).reduce(
                            (sum, entry) => sum + (entry.itemCount ?? 0),
                            0,
                          )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div
                className="rounded-2xl border border-charcoal/8 bg-cream p-4"
                data-testid="cost-budget-section"
              >
                <SubHeading>Budget</SubHeading>
                <div className="mt-3 flex flex-col gap-3">
                  <div className="w-full max-w-[15rem]">
                    {usingRoom ? (
                      <NumberField
                        id="cost-budget-room"
                        testId="cost-budget-room"
                        label={`Room budget (${currency})`}
                        value={roomBudgetAmount}
                        min={0}
                        suffix={currency}
                        disabled={!canEdit}
                        onCommit={handleRoomBudget}
                      />
                    ) : (
                      <NumberField
                        id="cost-budget-total"
                        testId="cost-budget-total"
                        label={`Overall budget (${currency})`}
                        value={totalBudgetAmount}
                        min={0}
                        suffix={currency}
                        disabled={!canEdit}
                        onCommit={handleTotalBudget}
                      />
                    )}
                  </div>
                  {budgetState.isSet && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-charcoal/8" aria-hidden="true">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          budgetState.isOver ? "bg-terracotta" : "bg-olive"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(0, (scopeTotal / currentBudgetAmount) * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                  <div className="w-full" data-testid="cost-budget-status">
                    {budgetState.isSet ? (
                      budgetState.isOver ? (
                        <InlineNote tone="error" testId="cost-over-budget">
                          Over budget by{" "}
                          {formatMoney(Math.abs(budgetState.remaining), currency)}. Trim a
                          category or apply a lower-cost alternative below.
                        </InlineNote>
                      ) : (
                        <InlineNote tone="success" testId="cost-budget-ok">
                          {formatMoney(budgetState.remaining, currency)} remaining of{" "}
                          {formatMoney(currentBudgetAmount, currency)} budget.
                        </InlineNote>
                      )
                    ) : (
                      <InlineNote testId="cost-budget-unset">
                        No budget set yet. Enter a target to track remaining budget and
                        over-budget alerts.
                      </InlineNote>
                    )}
                  </div>
                </div>
                {!usingRoom && (estimate.budget?.roomBudgetTotal ?? 0) > 0 && (
                  <p className="mt-3 text-[0.76rem] leading-relaxed text-taupe">
                    Room budgets add up to{" "}
                    {formatMoney(estimate.budget.roomBudgetTotal, currency)}.
                  </p>
                )}
              </div>

              {unpricedCustomModels.length > 0 && (
                <InlineNote tone="warning" testId="cost-unpriced-custom">
                  {unpricedCustomModels.length === 1
                    ? `1 custom model (${unpricedCustomModels[0]}) has no price yet and is counted as ${formatMoney(0, currency)}.`
                    : `${unpricedCustomModels.length} custom models have no price yet and are counted as ${formatMoney(0, currency)}.`}{" "}
                  Enter a price under Item prices so the estimate includes{" "}
                  {unpricedCustomModels.length === 1 ? "it" : "them"}.
                </InlineNote>
              )}

              <div data-testid="cost-categories">
                <SubHeading
                  right={
                    <span className="font-sans text-[0.72rem] font-semibold text-taupe">
                      {currency}
                    </span>
                  }
                >
                  Category breakdown
                </SubHeading>
                <ul className="mt-3 space-y-3">
                  {CATEGORY_ROWS.map((category) => {
                    const amount = categories[category] ?? 0;
                    const maxAmount = Math.max(
                      1,
                      ...CATEGORY_ROWS.map((entry) => categories[entry] ?? 0),
                    );
                    const share = Math.min(100, Math.round((amount / maxAmount) * 100));
                    return (
                      <li
                        key={category}
                        className="text-[0.82rem]"
                        data-testid={`cost-category-${category}`}
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 text-charcoal">
                            {COST_CATEGORY_LABELS[category]}
                          </span>
                          <span className="shrink-0 font-sans font-medium tabular-nums text-charcoal">
                            {formatMoney(amount, currency)}
                          </span>
                        </div>
                        <div
                          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-charcoal/6"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-terracotta/70 transition-all duration-300"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-4 space-y-2.5 border-t border-charcoal/10 pt-3.5 text-[0.82rem]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-taupe">Subtotal</dt>
                    <dd className="tabular-nums text-charcoal" data-testid="cost-subtotal">
                      {formatMoney(scopeEstimate.subtotal ?? 0, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-taupe">
                      {COST_CATEGORY_LABELS.miscellaneous} (
                      {formatNumber(
                        estimate.assumptions?.miscellaneousPercent ??
                          plan.pricing?.miscPercent ??
                          0,
                        2,
                      )}
                      %)
                    </dt>
                    <dd
                      className="tabular-nums text-charcoal"
                      data-testid="cost-category-miscellaneous"
                    >
                      {formatMoney(categories.miscellaneous ?? 0, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-charcoal/15 pt-2 font-semibold text-charcoal">
                    <dt>Total estimate</dt>
                    <dd className="tabular-nums" data-testid="cost-category-total">
                      {formatMoney(scopeTotal, currency)}
                    </dd>
                  </div>
                </dl>
              </div>

              {!usingRoom && (
                <div data-testid="cost-room-breakdown">
                  <SubHeading
                    right={
                      <span className="font-sans text-[0.72rem] font-medium text-taupe">
                        {roomEstimates.length}{" "}
                        {roomEstimates.length === 1 ? "room" : "rooms"}
                      </span>
                    }
                  >
                    Room breakdown
                  </SubHeading>
                  <ul className="mt-3 space-y-2">
                    {roomEstimates.map((roomEstimate) => {
                      const roomBudget =
                        plan.budget?.roomBudgets?.[roomEstimate.roomId] ?? 0;
                      const status = roomBudgetState(roomBudget, roomEstimate.total);
                      return (
                        <li key={roomEstimate.roomId}>
                          <button
                            type="button"
                            data-testid={`cost-room-row-${roomEstimate.roomId}`}
                            data-room-id={roomEstimate.roomId}
                            aria-label={`Estimate ${roomEstimate.roomName} on its own`}
                            onClick={() => {
                              setScope("room");
                              setRoomId(roomEstimate.roomId);
                            }}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-charcoal/8 bg-cream px-3.5 py-3 text-left transition-all duration-200 hover:border-charcoal/25 hover:bg-white hover:shadow-[0_8px_20px_-16px_rgba(39,34,29,0.4)]"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-sans text-[0.84rem] font-semibold leading-tight text-charcoal">
                                {roomEstimate.roomName}
                              </span>
                              <span className="mt-0.5 block truncate font-sans text-[0.72rem] text-taupe">
                                {formatNumber(roomEstimate.areaSqm, 2)} m&sup2; &middot;{" "}
                                {roomEstimate.itemCount}{" "}
                                {roomEstimate.itemCount === 1 ? "object" : "objects"}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-sans text-[0.82rem] font-semibold tabular-nums text-charcoal">
                                {formatMoney(roomEstimate.total, currency)}
                              </span>
                              {status.isSet && (
                                <span
                                  data-testid={`cost-room-budget-chip-${roomEstimate.roomId}`}
                                  className={`mt-1 inline-block rounded-full px-2 py-0.5 font-sans text-[0.66rem] font-semibold ${
                                    status.isOver
                                      ? "bg-terracotta/10 text-terracotta"
                                      : "bg-olive/15 text-[#4f5743]"
                                  }`}
                                >
                                  {status.isOver
                                    ? `Over by ${formatMoney(Math.abs(status.remaining), currency)}`
                                    : "Within budget"}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div data-testid="cost-alternatives">
                <SubHeading
                  right={
                    <span className="font-sans text-[0.72rem] font-medium text-taupe">Optional</span>
                  }
                >
                  Lower-cost alternatives
                </SubHeading>
                <p className="mt-2 text-[0.76rem] leading-relaxed text-taupe">
                  Suggestions only &mdash; nothing in your plan changes unless you apply one.
                </p>
                {visibleAlternatives.length === 0 ? (
                  <p
                    className="mt-3 rounded-xl border border-dashed border-charcoal/20 bg-linen/40 px-3.5 py-4 text-[0.8rem] leading-relaxed text-taupe"
                    data-testid="cost-no-alternatives"
                  >
                    {usingRoom
                      ? "No lower-cost swap was found for this room with your current rates and materials."
                      : "No lower-cost alternatives were found with your current rates and materials."}
                  </p>
                ) : (
                  <>
                    <ul className="mt-3 space-y-2.5" data-testid="cost-alternative-list">
                      {visibleAlternatives.map((alternative) => (
                        <li
                          key={alternative.id}
                          className="rounded-xl border border-charcoal/8 bg-linen/70 p-3.5"
                          data-testid="cost-alternative-row"
                          data-alternative-id={alternative.id}
                          data-alternative-kind={alternative.kind}
                          data-room-id={alternative.roomId}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[0.8rem] leading-snug text-charcoal">
                                <span className="text-taupe line-through decoration-taupe/50">
                                  {alternative.currentLabel}
                                </span>{" "}
                                <span aria-hidden="true">&rarr;</span>{" "}
                                <span className="font-semibold">
                                  {alternative.alternativeLabel}
                                </span>
                              </p>
                              <p className="mt-1 font-sans text-[0.72rem] text-taupe">
                                {alternative.roomName} &middot;{" "}
                                {alternative.kind === "flooring"
                                  ? "Flooring finish"
                                  : "Furniture swap"}
                              </p>
                            </div>
                            <span
                              className="shrink-0 rounded-full bg-olive/15 px-2.5 py-1 font-sans text-[0.7rem] font-semibold tabular-nums text-[#4f5743]"
                              title="Direct line saving before the miscellaneous allowance"
                            >
                              Save {formatMoney(alternative.estimatedSavings, currency)}
                            </span>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              data-testid={`apply-alternative-${alternative.kind}-${alternative.roomId}-${
                                alternative.kind === "flooring"
                                  ? alternative.alternativeId
                                  : alternative.replacementType
                              }`}
                              onClick={() => handleApplyAlternative(alternative)}
                              className={`${FP_BTN_OUTLINE} mt-2.5 h-8 rounded-lg`}
                            >
                              Apply alternative
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    {visibleAlternatives[0]?.note && (
                      <p
                        className="mt-2 text-[0.72rem] leading-relaxed text-taupe"
                        data-testid="cost-alternative-note"
                      >
                        {visibleAlternatives[0].note}
                      </p>
                    )}
                    <p
                      className="mt-1.5 text-[0.72rem] leading-relaxed text-taupe"
                      data-testid="cost-alternative-savings-note"
                    >
                      Savings shown are direct line savings before the{" "}
                      {formatNumber(
                        estimate.assumptions?.miscellaneousPercent ??
                          plan.pricing?.miscPercent ??
                          0,
                        2,
                      )}
                      % miscellaneous allowance, so applying one changes your total by the saving
                      plus or minus the allowance share.
                    </p>
                  </>
                )}
              </div>

              <div
                className="border-t border-charcoal/10 pt-3.5 text-[0.74rem] leading-relaxed text-taupe"
                data-testid="cost-assumptions"
              >
                <p data-testid="cost-illustrative-note">
                  {estimate.assumptions?.note ||
                    "All rates are illustrative planning defaults or your own entries. They are not live vendor quotations."}
                </p>
                <p className="mt-1.5">
                  Wall area uses perimeter &times;{" "}
                  {formatNumber(estimate.assumptions?.wallHeightM ?? 2.7, 2)} m (openings not
                  deducted). Labour is charged{" "}
                  {estimate.assumptions?.laborMode === "fixed"
                    ? "as a fixed amount"
                    : "per square metre of floor area"}
                  ; miscellaneous allowance{" "}
                  {formatNumber(
                    estimate.assumptions?.miscellaneousPercent ??
                      plan.pricing?.miscPercent ??
                      0,
                    2,
                  )}
                  %.
                </p>
              </div>
            </>
          )}

          {!scopeEstimate && (
            <div
              className="border-t border-charcoal/10 pt-3 text-[0.66rem] leading-relaxed text-taupe"
              data-testid="cost-assumptions"
            >
              <p data-testid="cost-illustrative-note">
                {estimate.assumptions?.note ||
                  "All rates are illustrative planning defaults or your own entries. They are not live vendor quotations."}
              </p>
            </div>
          )}
        </>
      ) : null}

      {!showEmpty && !invalidMessage && !estimate && !loading && !error && (
        <InlineNote data-testid="cost-idle">
          Adjust the plan or pricing to calculate an estimate.
        </InlineNote>
      )}
    </div>
  );
}
