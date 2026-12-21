import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, floorPlansApi } from "../lib/api";
import { useRealtime } from "../context/RealtimeContext";
import { formatDate } from "../lib/format";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import StudioFooter from "../components/layout/StudioFooter";
import Button from "../components/ui/Button";
import Dialog from "../components/ui/Dialog";
import Eyebrow from "../components/ui/Eyebrow";
import ConnectionStatusPill from "../components/collaboration/ConnectionStatusPill";
import InvitationsButton from "../components/collaboration/InvitationsButton";
import RoleBadge from "../components/collaboration/RoleBadge";
import ShareDialog from "../components/collaboration/ShareDialog";
import { roleDescription } from "../collaboration/roles";
import {
  ArrowUpRight,
  CubeIcon,
  LayoutIcon,
  PlusIcon,
  RulerIcon,
  ShareIcon,
  SofaIcon,
  SparklesIcon,
  TrashIcon,
} from "../components/ui/Icons";
import {
  CURRENCY_LOCALES,
  FLOOR_LIMITS,
  FLOOR_UNITS,
  defaultPricing,
  formatMoney,
  formatNumber,
  unitLabel,
  unitName,
} from "../floorplan/constants";
import { FP_BTN, FP_BTN_OUTLINE, FP_INPUT, FP_LABEL } from "../floorplan/ui";

const SHAPES = [
  { id: "rectangle", label: "Rectangle" },
  { id: "square", label: "Square" },
  { id: "lshape", label: "L-shape" },
  { id: "custom", label: "Custom polygon" },
];

function defaultDimensions(unit) {
  return unit === "ft" ? { width: 40, length: 32 } : { width: 12, length: 10 };
}

function CreateFloorPlanDialog({ onClose, onCreated }) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("m");
  const [width, setWidth] = useState("12");
  const [length, setLength] = useState("10");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const handleUnit = (nextUnit) => {
    if (nextUnit === unit) return;
    const dims = defaultDimensions(nextUnit);
    setUnit(nextUnit);
    setWidth(String(dims.width));
    setLength(String(dims.length));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const trimmed = name.trim();
    const nextErrors = {};
    if (!trimmed) nextErrors.name = "Give your floor plan a name.";
    else if (trimmed.length > 80) nextErrors.name = "Keep the name to 80 characters or fewer.";
    const limits = FLOOR_LIMITS[unit];
    const w = Number(width);
    const l = Number(length);
    if (!Number.isFinite(w) || w < limits.min || w > limits.max) {
      nextErrors.width = `Enter a width between ${limits.min} and ${limits.max} ${unitName(unit)}.`;
    }
    if (!Number.isFinite(l) || l < limits.min || l > limits.max) {
      nextErrors.length = `Enter a length between ${limits.min} and ${limits.max} ${unitName(unit)}.`;
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError("");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const data = await floorPlansApi.create({
        name: trimmed,
        unit,
        width: Math.round(w * 1000) / 1000,
        length: Math.round(l * 1000) / 1000,
        rooms: [],
        connections: [],
        pricing: defaultPricing(),
        budget: { total: 0, roomBudgets: {} },
      });
      onCreated(data.floorPlan);
    } catch (submitError) {
      if (submitError instanceof ApiError && submitError.errors) {
        setFieldErrors(submitError.errors);
      }
      setError(submitError?.message || "We couldn't create your floor plan just now. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={submitting}
      labelledBy="create-floor-plan-title"
      initialFocusRef={inputRef}
      dialogClassName="w-[calc(100%-1.5rem)] max-w-xl"
      bodyClassName="relative p-6 sm:p-8"
    >
      <Eyebrow>New floor plan</Eyebrow>
      <h2
        id="create-floor-plan-title"
        className="mt-4 pr-10 font-display text-[2.25rem] font-light leading-[1.02] tracking-[-0.035em] text-charcoal"
      >
        Start with the <span className="italic text-terracotta">whole floor.</span>
      </h2>
      <p className="mt-3 max-w-md text-[0.92rem] leading-[1.75] text-taupe">
        Set the outer floor dimensions now. You can add rectangular, L-shaped or drawn polygon rooms
        once the plan opens.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-sm leading-relaxed text-charcoal"
          >
            {error}
          </div>
        )}
        <label className="block" htmlFor="floor-plan-name">
          <span className={FP_LABEL}>Floor plan name</span>
          <input
            ref={inputRef}
            id="floor-plan-name"
            data-testid="create-floor-plan-name"
            type="text"
            value={name}
            maxLength={80}
            placeholder="e.g. Ground floor apartment"
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            className={`${FP_INPUT} mt-2`}
            aria-invalid={fieldErrors.name ? true : undefined}
          />
          {fieldErrors.name && (
            <span className="mt-1.5 block text-xs text-terracotta">{fieldErrors.name}</span>
          )}
        </label>

        <div>
          <span className={FP_LABEL}>Measurement unit</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {FLOOR_UNITS.map((option) => (
              <button
                key={option}
                type="button"
                data-testid={`create-unit-${option}`}
                aria-pressed={unit === option}
                onClick={() => handleUnit(option)}
                className={`h-10 rounded-xl border px-3 font-sans text-[0.8rem] font-semibold transition-all duration-200 ${
                  unit === option
                    ? "border-espresso bg-espresso text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)]"
                    : "border-charcoal/14 bg-cream text-charcoal hover:border-charcoal/35 hover:bg-white"
                }`}
              >
                {option === "ft" ? "Feet" : "Metres"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block" htmlFor="floor-plan-width">
            <span className={FP_LABEL}>Floor width ({unitLabel(unit)})</span>
            <input
              id="floor-plan-width"
              data-testid="create-floor-plan-width"
              type="number"
              inputMode="decimal"
              step="any"
              min={FLOOR_LIMITS[unit].min}
              max={FLOOR_LIMITS[unit].max}
              value={width}
              onChange={(event) => setWidth(event.target.value)}
              className={`${FP_INPUT} mt-2 editor-number`}
            />
            {fieldErrors.width && (
              <span className="mt-1.5 block text-xs text-terracotta">{fieldErrors.width}</span>
            )}
          </label>
          <label className="block" htmlFor="floor-plan-length">
            <span className={FP_LABEL}>Floor length ({unitLabel(unit)})</span>
            <input
              id="floor-plan-length"
              data-testid="create-floor-plan-length"
              type="number"
              inputMode="decimal"
              step="any"
              min={FLOOR_LIMITS[unit].min}
              max={FLOOR_LIMITS[unit].max}
              value={length}
              onChange={(event) => setLength(event.target.value)}
              className={`${FP_INPUT} mt-2 editor-number`}
            />
            {fieldErrors.length && (
              <span className="mt-1.5 block text-xs text-terracotta">{fieldErrors.length}</span>
            )}
          </label>
        </div>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 font-sans text-[0.82rem] font-semibold text-taupe transition-colors hover:bg-parchment hover:text-charcoal disabled:opacity-50"
          >
            Cancel
          </button>
          <Button
            type="submit"
            compact
            loading={submitting}
            data-testid="create-floor-plan-submit"
          >
            {submitting ? "Creating plan..." : "Create floor plan"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteFloorPlanDialog({ plan, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await floorPlansApi.remove(plan.id);
      onDeleted(plan);
    } catch (deleteError) {
      setError(deleteError?.message || "We couldn't delete this floor plan just now.");
      setDeleting(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      disableClose={deleting}
      labelledBy="delete-floor-plan-title"
      dialogClassName="w-[calc(100%-1.5rem)] max-w-md"
      bodyClassName="relative p-6 sm:p-8"
    >
      <Eyebrow>Remove floor plan</Eyebrow>
      <h2
        id="delete-floor-plan-title"
        className="mt-4 pr-10 break-words font-display text-[2rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
      >
        Delete <span className="italic text-terracotta">{plan.name}</span>?
      </h2>
      <p className="mt-3 text-[0.9rem] leading-[1.75] text-taupe">
        This removes the rooms, furniture placements, openings and cost settings stored in this floor
        plan. Uploaded models in My Models are not affected.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-3.5 py-2.5 text-sm"
        >
          {error}
        </p>
      )}
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={deleting}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-4 font-sans text-[0.82rem] font-semibold text-charcoal transition-colors hover:border-charcoal/35 hover:bg-white disabled:opacity-50"
        >
          Keep plan
        </button>
        <Button
          variant="danger"
          compact
          onClick={handleDelete}
          loading={deleting}
          data-testid="confirm-delete-floor-plan"
        >
          {deleting ? "Deleting..." : "Delete floor plan"}
        </Button>
      </div>
    </Dialog>
  );
}

function PlanGlyph({ plan }) {
  const ratio = Math.min(1, 112 / Math.max(Number(plan.width) || 1, Number(plan.length) || 1, 1));
  const w = Math.max(34, (Number(plan.width) || 1) * ratio * 1.55);
  const h = Math.max(28, (Number(plan.length) || 1) * ratio * 1.45);
  const roomCount = Math.max(0, Number(plan.roomCount) || 0);
  const cells =
    roomCount >= 4 ? 4 : roomCount >= 3 ? 3 : roomCount >= 2 ? 2 : roomCount === 1 ? 1 : 0;

  return (
    <div
      className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl border border-charcoal/8 bg-[#ece2d2]"
      aria-hidden="true"
    >
      <div className="paper-grid absolute inset-0 opacity-55" />
      <div className="absolute inset-0 bg-[radial-gradient(16rem_10rem_at_50%_35%,rgba(255,253,249,0.65),transparent_75%)]" />
      <div
        className="relative border-[3px] border-charcoal/70 bg-[#e2d0b5] shadow-[0_16px_30px_-20px_rgba(39,34,29,0.55)]"
        style={{ width: `${w}px`, height: `${h}px` }}
      >
        {cells >= 2 && (
          <>
            <span className="absolute bottom-0 left-1/2 top-0 w-[2px] bg-charcoal/60" />
            {cells === 4 && <span className="absolute left-0 right-0 top-1/2 h-[2px] bg-charcoal/60" />}
          </>
        )}
        {cells === 3 && (
          <span className="absolute bottom-0 left-0 right-0 top-1/2 h-[2px] bg-charcoal/60" />
        )}
        <span className="absolute left-[18%] top-[20%] h-2 w-2 rounded-[2px] bg-terracotta/65" />
        {cells >= 2 && <span className="absolute right-[18%] top-[22%] h-2.5 w-3 rounded-[2px] bg-olive/55" />}
        {cells >= 3 && <span className="absolute bottom-[18%] left-[20%] h-2 w-3 rounded-[2px] bg-cream/85" />}
      </div>
      <span className="absolute left-3 top-3 h-2.5 w-2.5 border-l border-t border-terracotta/70" />
      <span className="absolute bottom-3 right-3 h-2.5 w-2.5 border-b border-r border-terracotta/70" />
      <RulerIcon className="absolute bottom-3 left-3 h-3.5 w-3.5 text-charcoal/35" />
    </div>
  );
}

function PlanCard({ plan, index, onDelete, onShare }) {
  let areaLabel;
  try {
    areaLabel = `${formatNumber(plan.totalAreaSqm, 1)} m\u00b2`;
  } catch {
    areaLabel = "—";
  }
  const role = plan.role ?? "owner";
  const canManage = plan.canManage ?? role === "owner";
  const canEdit = plan.canEdit ?? role !== "viewer";
  const shared = role !== "owner";
  const ownerName = plan.owner?.name || "the floor plan owner";
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-[1.4rem] border border-charcoal/10 bg-cream p-4 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-charcoal/20 hover:shadow-lift sm:p-5"
      data-testid={`floor-plan-card-${plan.id}`}
      data-floor-plan-name={plan.name}
      data-role={role}
      data-shared={shared ? "true" : "false"}
    >
      <div className="relative">
        <PlanGlyph plan={plan} />
        <span className="absolute left-3 top-3 rounded-full border border-charcoal/10 bg-cream/90 px-2.5 py-1 font-sans text-[0.64rem] font-semibold text-taupe backdrop-blur-sm">
          Plan {String(index + 1).padStart(2, "0")}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-espresso/90 px-2.5 py-1 font-sans text-[0.64rem] font-semibold text-ivory backdrop-blur-sm">
          {plan.unit === "ft" ? "Feet" : "Metres"}
        </span>
      </div>

      <div className="mt-5 min-w-0 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <RoleBadge
            role={role}
            title={
              shared
                ? `${roleDescription(role)} Shared by ${ownerName}.`
                : roleDescription(role)
            }
          />
          {shared && (
            <p
              data-testid={`floor-plan-owner-${plan.id}`}
              className="min-w-0 truncate font-sans text-[0.72rem] font-medium text-taupe"
              title={`Shared by ${ownerName}`}
            >
              Shared by <span className="font-semibold text-charcoal">{ownerName}</span>
            </p>
          )}
          {!shared && canEdit === false && (
            <span className="font-sans text-[0.72rem] font-medium text-taupe">
              Read-only access
            </span>
          )}
        </div>
        <p className="mt-2.5 font-sans text-[0.76rem] font-medium text-taupe">
          {formatNumber(plan.width, 2)} &times; {formatNumber(plan.length, 2)} {unitLabel(plan.unit)}{" "}
          overall floor
        </p>
        <h3 className="mt-1.5 break-words font-display text-[1.6rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
          {plan.name}
        </h3>
      </div>

      <dl className="mx-1 mt-5 grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl border border-charcoal/8 bg-linen/70 px-4 py-4 text-sm">
        <div>
          <dt className="font-sans text-[0.7rem] font-semibold text-taupe">Rooms</dt>
          <dd className="mt-1 font-display text-[1.35rem] leading-none text-charcoal">
            {plan.roomCount ?? 0}
          </dd>
        </div>
        <div>
          <dt className="font-sans text-[0.7rem] font-semibold text-taupe">Floor area</dt>
          <dd className="mt-1 font-display text-[1.35rem] leading-none text-charcoal">{areaLabel}</dd>
        </div>
        <div>
          <dt className="font-sans text-[0.7rem] font-semibold text-taupe">Openings</dt>
          <dd className="mt-1 font-display text-[1.35rem] leading-none text-charcoal">
            {plan.connectionCount ?? 0}
          </dd>
        </div>
        <div>
          <dt className="font-sans text-[0.7rem] font-semibold text-taupe">Estimated cost</dt>
          <dd
            className="mt-1 break-words font-display text-[1.2rem] leading-tight text-charcoal"
            data-testid="plan-card-estimate"
          >
            {formatMoney(plan.estimatedTotal ?? 0, plan.currency ?? "INR")}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex items-center justify-between gap-3 px-1 pt-5">
        <p className="font-sans text-[0.74rem] text-taupe">
          {plan.updatedAt ? `Updated ${formatDate(plan.updatedAt)}` : "New plan"}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2 px-1 pb-1">
        <Link
          to={`/floor-plans/${plan.id}`}
          data-testid={`open-floor-plan-${plan.id}`}
          className={`${FP_BTN} flex-1`}
        >
          {canEdit ? "Open plan" : "View plan"}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => onShare(plan)}
          aria-label={canManage ? `Share ${plan.name}` : `View access for ${plan.name}`}
          title={canManage ? "Share and manage access" : "View sharing details"}
          data-testid={`share-floor-plan-${plan.id}`}
          className={`${FP_BTN_OUTLINE} h-9 w-9 shrink-0 px-0`}
        >
          <ShareIcon className="h-4 w-4" />
        </button>
        {canManage && (
          <button
            type="button"
            onClick={() => onDelete(plan)}
            aria-label={`Delete ${plan.name}`}
            title="Delete floor plan"
            data-testid={`delete-floor-plan-${plan.id}`}
            className={`${FP_BTN_OUTLINE} h-9 w-9 shrink-0 px-0 hover:border-terracotta hover:bg-terracotta hover:text-ivory`}
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </article>
  );
}

const STEPS = [
  {
    icon: LayoutIcon,
    title: "Lay out rooms",
    text: "Draw the outer floor, then add rectangular, L-shaped or custom rooms.",
  },
  {
    icon: SofaIcon,
    title: "Furnish each room",
    text: "Place furniture and your own models, then add doors and windows.",
  },
  {
    icon: CubeIcon,
    title: "Review in 3D & cost",
    text: "Check the whole home in 3D and estimate costs room by room.",
  },
];

export default function FloorPlansPage() {
  const navigate = useNavigate();
  const { floorplansVersion } = useRealtime();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(null);
  const [sharingPlan, setSharingPlan] = useState(null);
  const [notice, setNotice] = useState("");
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const initial = !loadedRef.current;
    if (initial) setLoading(true);
    if (initial) setError("");
    floorPlansApi
      .list()
      .then((data) => {
        if (cancelled) return;
        loadedRef.current = true;
        setPlans(Array.isArray(data.floorPlans) ? data.floorPlans : []);
        setError("");
        setLoading(false);
      })
      .catch((requestError) => {
        if (cancelled) return;
        if (requestError?.status === 401) {
          setLoading(false);
          return;
        }
        if (initial || !loadedRef.current) {
          setError(
            requestError?.message || "We couldn't load your floor plans just now.",
          );
        }
        // A background refresh can fail while offline; keep the plans already
        // on screen. Reconnecting triggers another refresh automatically.
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, floorplansVersion]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleCreated = (plan) => {
    setCreateOpen(false);
    if (plan?.id) navigate(`/floor-plans/${plan.id}`);
  };

  const handleDeleted = (plan) => {
    setPlans((current) => current.filter((item) => item.id !== plan.id));
    setDeletingPlan(null);
    setNotice("Floor plan deleted.");
  };

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <DashboardNavbar />

      <main id="main-content" className="bg-ivory">
        <section
          className="relative overflow-hidden border-b border-charcoal/10 bg-ivory"
          aria-labelledby="floor-plans-title"
        >
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(46rem_28rem_at_10%_0%,rgba(214,191,162,0.26),transparent_72%),radial-gradient(34rem_24rem_at_100%_80%,rgba(105,112,91,0.09),transparent_70%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-[90rem] px-6 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-18">
            <div className="grid gap-9 lg:grid-cols-12 lg:items-center lg:gap-10">
              <div className="lg:col-span-7">
                <Eyebrow>Whole-floor studio</Eyebrow>
                <h1
                  id="floor-plans-title"
                  className="mt-5 max-w-3xl break-words font-display text-[clamp(2.6rem,5.6vw,4.75rem)] font-light leading-[0.95] tracking-[-0.04em] text-charcoal"
                >
                  Floor <span className="italic text-terracotta">Plans.</span>
                </h1>
                <p className="mt-6 max-w-2xl text-[0.96rem] leading-[1.8] text-taupe">
                  Arrange connected rooms on one floor, cut real doors and windows through shared
                  walls, place furniture and your uploaded models, then review the whole home in 3D
                  and plan costs room by room.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    onClick={() => setCreateOpen(true)}
                    icon={<PlusIcon className="h-4 w-4" />}
                    className="w-full sm:w-auto"
                    data-testid="open-create-floor-plan"
                  >
                    New Floor Plan
                  </Button>
                  <Link
                    to="/dashboard#designs"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.82rem] font-semibold text-charcoal transition-all hover:border-charcoal/35 hover:bg-white"
                  >
                    Or design a single room
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="surface-card rounded-[1.6rem] bg-cream/90 p-5 backdrop-blur-sm sm:p-6">
                  <p className="inline-flex items-center gap-2 font-sans text-[0.72rem] font-semibold uppercase tracking-[0.13em] text-terracotta">
                    <SparklesIcon className="h-3.5 w-3.5" />
                    How a floor plan comes together
                  </p>
                  <ol className="mt-4 space-y-3.5">
                    {STEPS.map((step, index) => {
                      const Icon = step.icon;
                      return (
                        <li key={step.title} className="flex items-start gap-3.5">
                          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment text-charcoal">
                            <Icon className="h-4 w-4" />
                            <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-espresso font-sans text-[0.64rem] font-bold text-ivory">
                              {index + 1}
                            </span>
                          </span>
                          <div className="min-w-0 pt-0.5">
                            <p className="font-sans text-[0.86rem] font-semibold text-charcoal">
                              {step.title}
                            </p>
                            <p className="mt-0.5 text-[0.8rem] leading-relaxed text-taupe">
                              {step.text}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-ivory py-12 sm:py-16" aria-labelledby="saved-plans-title">
          <div className="mx-auto max-w-[90rem] px-6 sm:px-8 lg:px-10">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Eyebrow>Your plans</Eyebrow>
                <h2
                  id="saved-plans-title"
                  className="mt-3.5 font-display text-[clamp(2.05rem,3.5vw,2.9rem)] font-light leading-none tracking-[-0.035em] text-charcoal"
                >
                  Saved Floor Plans
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <ConnectionStatusPill showLabel />
                <InvitationsButton />
                {!loading && !error && (
                  <p
                    className="inline-flex w-fit items-center rounded-full border border-charcoal/10 bg-cream px-3.5 py-1.5 font-sans text-[0.76rem] font-semibold text-taupe"
                    data-testid="floor-plans-count"
                  >
                    {plans.length === 0
                      ? "No floor plans yet"
                      : `${plans.length} ${plans.length === 1 ? "plan" : "plans"} saved`}
                  </p>
                )}
              </div>
            </div>

            {notice && (
              <div
                role="status"
                className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-olive/25 bg-olive/[0.09] px-4 py-3 text-sm text-charcoal"
              >
                {notice}
                <button
                  type="button"
                  onClick={() => setNotice("")}
                  className="rounded-lg px-2 py-1 text-[0.76rem] font-semibold text-olive hover:bg-olive/10"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mt-8">
              {loading ? (
                <div
                  className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3"
                  aria-busy="true"
                  data-testid="floor-plans-loading"
                >
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-[26rem] animate-pulse rounded-[1.4rem] border border-charcoal/10 bg-cream/70"
                    />
                  ))}
                </div>
              ) : error ? (
                <div className="surface-card bg-parchment p-8 sm:p-12">
                  <Eyebrow>Plans unavailable</Eyebrow>
                  <h3 className="mt-5 max-w-lg font-display text-[clamp(1.8rem,3vw,2.5rem)] font-light leading-[1.05] tracking-[-0.03em] text-charcoal">
                    We couldn&rsquo;t open your floor plans.
                  </h3>
                  <p className="mt-4 max-w-md text-[0.94rem] leading-[1.8] text-taupe">{error}</p>
                  <div className="mt-6">
                    <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>
                      Try again
                    </Button>
                  </div>
                </div>
              ) : plans.length === 0 ? (
                <div
                  className="surface-card grid overflow-hidden lg:grid-cols-12"
                  data-testid="floor-plans-empty"
                >
                  <div className="flex flex-col justify-center bg-cream p-7 sm:p-10 lg:col-span-7 lg:p-12">
                    <Eyebrow>An empty floor</Eyebrow>
                    <h3 className="mt-5 max-w-xl font-display text-[clamp(2rem,3.6vw,3rem)] font-light leading-[1.03] tracking-[-0.035em] text-charcoal">
                      Your first layout <span className="italic text-terracotta">starts here.</span>
                    </h3>
                    <p className="mt-5 max-w-lg text-[0.94rem] leading-[1.8] text-taupe">
                      Create a floor plan, draw the outer floor, then add rooms. Bedrooms, attached
                      bathrooms, corridors and balconies stay connected with real doors and windows.
                    </p>
                    <div className="mt-7">
                      <Button
                        onClick={() => setCreateOpen(true)}
                        icon={<PlusIcon className="h-4 w-4" />}
                      >
                        Create your first floor plan
                      </Button>
                    </div>
                  </div>
                  <div className="relative flex min-h-[17rem] items-center justify-center overflow-hidden border-t border-charcoal/10 bg-[#e9dfd0] p-8 lg:col-span-5 lg:border-l lg:border-t-0">
                    <div className="paper-grid absolute inset-0 opacity-65" aria-hidden="true" />
                    <div className="relative grid w-52 grid-cols-2 gap-2 rounded-xl border-[3px] border-charcoal/70 bg-[#f4ecdf] p-2.5 shadow-[0_28px_60px_-38px_rgba(36,33,29,0.65)]">
                      <div className="col-span-2 flex h-16 items-end justify-between rounded-md border border-charcoal/25 bg-[#dfc9ab] p-2">
                        <span className="font-sans text-[0.66rem] font-semibold text-charcoal/75">
                          Living
                        </span>
                        <SofaIcon className="h-3.5 w-3.5 text-charcoal/50" />
                      </div>
                      <div className="flex h-24 items-end rounded-md border border-charcoal/25 bg-[#d5d7c5] p-2">
                        <span className="font-sans text-[0.66rem] font-semibold text-charcoal/75">
                          Bedroom
                        </span>
                      </div>
                      <div className="flex h-24 items-end rounded-md border border-charcoal/25 bg-[#c8dad6] p-2">
                        <span className="font-sans text-[0.66rem] font-semibold text-charcoal/75">
                          Bath
                        </span>
                      </div>
                    </div>
                    <span className="absolute bottom-5 right-5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-charcoal/10 bg-cream/85 text-terracotta backdrop-blur-sm">
                      <CubeIcon className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" data-testid="floor-plans-grid">
                  {plans.map((plan, index) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      index={index}
                      onDelete={setDeletingPlan}
                      onShare={setSharingPlan}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <StudioFooter />

      {createOpen && (
        <CreateFloorPlanDialog onClose={() => setCreateOpen(false)} onCreated={handleCreated} />
      )}
      {deletingPlan && (
        <DeleteFloorPlanDialog
          plan={deletingPlan}
          onClose={() => setDeletingPlan(null)}
          onDeleted={handleDeleted}
        />
      )}
      {sharingPlan && (
        <ShareDialog
          key={sharingPlan.id}
          floorPlanId={sharingPlan.id}
          floorPlanName={sharingPlan.name}
          onClose={() => setSharingPlan(null)}
        />
      )}
    </>
  );
}
