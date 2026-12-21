import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, designsApi } from "../lib/api";
import {
  ROOM_LIMITS,
  convertDimensionInput,
  formatNumber,
  unitLabel,
  unitName,
  validateRoomSetup,
} from "../editor/editorUtils";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import StudioFooter from "../components/layout/StudioFooter";
import Button from "../components/ui/Button";
import Eyebrow from "../components/ui/Eyebrow";
import { TextField } from "../components/ui/FormField";
import { ArrowLeftIcon, ArrowRight } from "../components/ui/Icons";

const UNIT_OPTIONS = [
  { id: "m", label: "Metres", code: "m" },
  { id: "ft", label: "Feet", code: "ft" },
];

function PreviewPanel({ unit, width, length }) {
  const preview = useMemo(() => {
    const parsedWidth = Number(String(width).trim());
    const parsedLength = Number(String(length).trim());
    if (
      !String(width).trim() ||
      !String(length).trim() ||
      !Number.isFinite(parsedWidth) ||
      !Number.isFinite(parsedLength) ||
      parsedWidth <= 0 ||
      parsedLength <= 0
    ) {
      return null;
    }

    const boxRatio = 4 / 3;
    const roomRatio = parsedWidth / parsedLength;
    let widthPercent;
    let heightPercent;

    if (roomRatio >= boxRatio) {
      widthPercent = 82;
      heightPercent = ((0.82 * boxRatio) / roomRatio) * 100;
    } else {
      heightPercent = 82;
      widthPercent = (0.82 * roomRatio / boxRatio) * 100;
    }

    return {
      width: parsedWidth,
      length: parsedLength,
      area: parsedWidth * parsedLength,
      widthPercent,
      heightPercent,
    };
  }, [width, length]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-charcoal/10 bg-parchment p-6 sm:p-8 lg:p-10">
      <div className="paper-grid absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Footprint preview
            </p>
            <p className="mt-3 break-words font-display text-[1.9rem] font-normal leading-none tracking-[-0.025em] text-charcoal">
              {preview
                ? `${formatNumber(preview.width)} × ${formatNumber(preview.length)} ${unitLabel(unit)}`
                : "Awaiting dimensions"}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-charcoal/10 bg-cream px-2.5 py-1 font-sans text-[0.7rem] font-semibold text-taupe">
            {unitLabel(unit)}
          </span>
        </div>

        <div className="relative mt-9 aspect-[4/3] w-full">
          {preview ? (
            <div
              className="absolute inset-0 flex items-center justify-center"
              role="img"
              aria-label={`Room footprint preview, ${formatNumber(preview.width)} by ${formatNumber(
                preview.length,
              )} ${unitName(unit)}`}
            >
              <div
                className="relative flex items-center justify-center"
                style={{
                  width: `${preview.widthPercent}%`,
                  height: `${preview.heightPercent}%`,
                }}
              >
                <div
                  className="absolute inset-0 rounded-lg bg-[#faf6ef] shadow-[0_22px_48px_-28px_rgba(36,33,29,0.5)]"
                  aria-hidden="true"
                />
                <div className="paper-grid absolute inset-0 rounded-lg opacity-80" aria-hidden="true" />
                <div
                  className="absolute inset-0 rounded-lg border-[5px] border-[#3a342d]"
                  aria-hidden="true"
                />
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap font-sans text-[0.72rem] font-semibold text-taupe">
                  {formatNumber(preview.width)} {unitLabel(unit)}
                </span>
                <span className="absolute -left-3 top-1/2 -translate-x-full -translate-y-1/2 -rotate-90 whitespace-nowrap font-sans text-[0.72rem] font-semibold text-taupe">
                  {formatNumber(preview.length)} {unitLabel(unit)}
                </span>
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl border border-dashed border-charcoal/20 bg-cream/40 px-6 text-center">
              <p className="max-w-xs text-[0.86rem] leading-relaxed text-taupe">
                Enter a positive width and length to see how this room takes shape.
              </p>
            </div>
          )}
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/8 pt-4">
          <p className="font-sans text-[0.72rem] font-medium text-taupe">
            Illustrative proportions
          </p>
          {preview && (
            <p className="rounded-full bg-cream px-2.5 py-0.5 font-sans text-[0.74rem] font-semibold tabular-nums text-charcoal">
              {formatNumber(preview.area, 2)} {unit === "ft" ? "sq ft" : "m²"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RoomSetupScreen({ designId, designName, onSaved }) {
  const [name, setName] = useState("");
  const [width, setWidth] = useState("5");
  const [length, setLength] = useState("4");
  const [unit, setUnit] = useState("m");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef(null);
  const widthRef = useRef(null);
  const lengthRef = useRef(null);

  const limits = ROOM_LIMITS[unit] ?? ROOM_LIMITS.m;

  const clearFieldError = (field) => {
    setErrors((current) => (current[field] ? { ...current, [field]: "" } : current));
    if (formError) setFormError("");
  };

  const validateSingle = (field) => {
    const result = validateRoomSetup({ name, width, length, unit });
    setErrors((current) => ({ ...current, [field]: result.errors[field] ?? "" }));
  };

  const handleUnitChange = (nextUnit) => {
    if (nextUnit === unit || submitting) return;
    setWidth((value) => convertDimensionInput(value, unit, nextUnit));
    setLength((value) => convertDimensionInput(value, unit, nextUnit));
    setUnit(nextUnit);
    setErrors((current) => ({ ...current, width: "", length: "", unit: "" }));
    setFormError("");
  };

  const focusFirstError = (nextErrors) => {
    if (nextErrors.name) nameRef.current?.focus();
    else if (nextErrors.width) widthRef.current?.focus();
    else if (nextErrors.length) lengthRef.current?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const result = validateRoomSetup({ name, width, length, unit });
    if (Object.keys(result.errors).length > 0) {
      setErrors(result.errors);
      setFormError("");
      focusFirstError(result.errors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      const data = await designsApi.update(designId, { room: result.values });
      onSaved(data.design);
    } catch (submitError) {
      if (submitError instanceof ApiError) {
        const serverErrors = submitError.errors ?? {};
        const mappedErrors = {
          name: serverErrors["room.name"] ?? serverErrors.room ?? "",
          width: serverErrors["room.width"] ?? "",
          length: serverErrors["room.length"] ?? "",
          unit: serverErrors["room.unit"] ?? "",
        };
        const hasFieldErrors = Object.values(mappedErrors).some(Boolean);

        if (hasFieldErrors) {
          setErrors(mappedErrors);
          focusFirstError(mappedErrors);
        }

        if (submitError.status === 404) {
          setFormError(
            "This design no longer exists or isn't part of your studio. Head back to your dashboard to choose another.",
          );
        } else if (submitError.status === 503 || submitError.code === "DATABASE_UNAVAILABLE") {
          setFormError(
            "The studio database is unavailable right now, so this room couldn't be saved. Please try again in a moment.",
          );
        } else if (submitError.status === 401) {
          setFormError("Your session has expired. Sign in again to set up this room.");
        } else if (!hasFieldErrors) {
          setFormError(
            submitError.message || "We couldn't save your room just now. Please try again.",
          );
        }
      } else {
        setFormError("We couldn't save your room just now. Please try again.");
      }
      setSubmitting(false);
    }
  };

  const shortUnit = unitLabel(unit);
  const unitWord = unitName(unit);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <DashboardNavbar />

      <main id="main-content" className="min-h-[calc(100svh-5rem)] bg-ivory">
        <section className="border-b border-charcoal/8">
          <div className="mx-auto max-w-[90rem] px-6 pb-10 pt-8 sm:px-8 lg:px-10 lg:pb-14 lg:pt-10">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg font-sans text-[0.78rem] font-semibold text-taupe transition-colors duration-200 hover:text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              Back to dashboard
            </Link>

            <div className="mt-8 max-w-3xl">
              <Eyebrow>Room setup</Eyebrow>
              <h1 className="mt-5 break-words font-display text-[clamp(2.6rem,5.4vw,4.6rem)] font-light leading-[0.96] tracking-[-0.045em] text-charcoal">
                Set the stage for{" "}
                <span className="italic text-terracotta">{designName}.</span>
              </h1>
              <p className="mt-6 max-w-xl text-[0.96rem] leading-[1.8] text-taupe">
                Give the room a name and its true proportions. Every piece you place next will be
                drawn to scale inside these walls.
              </p>
            </div>
          </div>
        </section>

        <section
          className="mx-auto max-w-[90rem] px-6 py-12 sm:px-8 lg:px-10 lg:py-16"
          aria-label="Room details"
        >
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-7 xl:col-span-6">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-2xl border border-charcoal/10 bg-parchment/50 p-6 sm:p-8 lg:p-10"
              >
                <div className="flex items-baseline justify-between gap-4 border-b border-charcoal/8 pb-5">
                  <h2 className="font-display text-[1.7rem] font-normal leading-none tracking-[-0.025em] text-charcoal">
                    Room details
                  </h2>
                  <span className="rounded-full border border-charcoal/10 bg-cream px-2.5 py-1 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-taupe">
                    Step 01
                  </span>
                </div>

                <fieldset className="mt-7">
                  <legend className="font-sans text-[0.74rem] font-semibold text-charcoal/65">
                    Measurement unit
                  </legend>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-charcoal/8 bg-linen p-1">
                    {UNIT_OPTIONS.map((option) => {
                      const active = unit === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleUnitChange(option.id)}
                          className={`flex items-baseline justify-between gap-3 rounded-lg px-4 py-2.5 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                            active
                              ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
                              : "text-charcoal hover:bg-cream"
                          }`}
                        >
                          <span className="font-display text-[1.1rem] font-medium leading-none">
                            {option.label}
                          </span>
                          <span
                            className={`font-sans text-[0.72rem] font-semibold ${
                              active ? "text-ivory/70" : "text-taupe"
                            }`}
                          >
                            {option.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="mt-7">
                  <TextField
                    id="room-name"
                    name="roomName"
                    label="Room name"
                    placeholder="e.g. Sunlit living room"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      clearFieldError("name");
                    }}
                    onBlur={() => validateSingle("name")}
                    error={errors.name || undefined}
                    hint={!errors.name ? "Up to 80 characters." : undefined}
                    maxLength={80}
                    autoComplete="off"
                    inputRef={nameRef}
                    inputClassName="text-[1.05rem]"
                    required
                  />
                </div>

                <div className="mt-7 grid gap-6 sm:grid-cols-2">
                  <TextField
                    id="room-width"
                    name="roomWidth"
                    label={`Width (${shortUnit})`}
                    placeholder={unit === "m" ? "5" : "16.4"}
                    value={width}
                    onChange={(event) => {
                      setWidth(event.target.value);
                      clearFieldError("width");
                    }}
                    onBlur={() => validateSingle("width")}
                    error={errors.width || undefined}
                    hint={
                      !errors.width
                        ? `Between ${limits.min} and ${limits.max} ${unitWord}.`
                        : undefined
                    }
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    inputRef={widthRef}
                    inputClassName="text-[1.05rem] tabular-nums"
                    required
                  />
                  <TextField
                    id="room-length"
                    name="roomLength"
                    label={`Length (${shortUnit})`}
                    placeholder={unit === "m" ? "4" : "13.12"}
                    value={length}
                    onChange={(event) => {
                      setLength(event.target.value);
                      clearFieldError("length");
                    }}
                    onBlur={() => validateSingle("length")}
                    error={errors.length || undefined}
                    hint={
                      !errors.length
                        ? `Between ${limits.min} and ${limits.max} ${unitWord}.`
                        : undefined
                    }
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    inputRef={lengthRef}
                    inputClassName="text-[1.05rem] tabular-nums"
                    required
                  />
                </div>

                {errors.unit && (
                  <p role="alert" className="mt-4 text-[0.78rem] leading-relaxed text-terracotta">
                    {errors.unit}
                  </p>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="mt-6 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
                  >
                    {formError}
                  </div>
                )}

                <div className="mt-8 flex flex-col-reverse gap-5 border-t border-charcoal/8 pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    to="/dashboard"
                    className="text-center font-sans text-[0.82rem] font-semibold text-taupe transition-colors duration-200 hover:text-charcoal sm:text-left"
                  >
                    Cancel
                  </Link>
                  <Button
                    type="submit"
                    loading={submitting}
                    icon={<ArrowRight className="h-4 w-4" />}
                    className="w-full sm:w-auto"
                  >
                    {submitting ? "Setting up room…" : "Open the editor"}
                  </Button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5 xl:col-span-6">
              <PreviewPanel unit={unit} width={width} length={length} />

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-charcoal/10 bg-cream p-5">
                  <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                    Next
                  </p>
                  <p className="mt-2.5 font-display text-[1.15rem] leading-tight tracking-[-0.02em] text-charcoal">
                    Place your <span className="italic text-terracotta">furniture.</span>
                  </p>
                  <p className="mt-2 text-[0.82rem] leading-relaxed text-taupe">
                    Drag pieces from the library onto the plan, then refine them to the centimetre.
                  </p>
                </div>
                <div className="rounded-2xl border border-charcoal/10 bg-cream p-5">
                  <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
                    Save
                  </p>
                  <p className="mt-2.5 font-display text-[1.15rem] leading-tight tracking-[-0.02em] text-charcoal">
                    Kept in your <span className="italic text-terracotta">studio.</span>
                  </p>
                  <p className="mt-2 text-[0.82rem] leading-relaxed text-taupe">
                    Your room is stored with the design, ready whenever you come back to it.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <StudioFooter />
    </>
  );
}
