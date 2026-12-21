import {
  Component,
  Suspense,
  lazy,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { modelsApi } from "../lib/api";
import { formatBytes, formatDate } from "../lib/format";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import StudioFooter from "../components/layout/StudioFooter";
import UploadModelDialog from "../components/models/UploadModelDialog";
import RenameModelDialog from "../components/models/RenameModelDialog";
import DeleteModelDialog from "../components/models/DeleteModelDialog";
import Button from "../components/ui/Button";
import Dialog from "../components/ui/Dialog";
import Eyebrow from "../components/ui/Eyebrow";
import {
  CloseIcon,
  CubeIcon,
  EyeIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon,
} from "../components/ui/Icons";

const PREVIEW_BUTTON =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-espresso bg-espresso px-3.5 font-sans text-[0.76rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta";
const ROW_BUTTON =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-charcoal/12 bg-cream px-3.5 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta";
const DANGER_BUTTON =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-charcoal/12 bg-cream px-3.5 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta";

class PreviewDialogBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Model preview dialog error:", error, info);
  }

  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

function PreviewFallbackDialog({ model, loading = false, onRetry, onClose }) {
  return (
    <Dialog
      onClose={onClose}
      labelledBy="model-preview-fallback-title"
      dialogClassName="w-[calc(100%-1.5rem)] max-w-5xl"
      bodyClassName="relative flex flex-col"
    >
      <div className="border-b border-charcoal/8 px-5 py-4 pr-16 sm:px-7 sm:py-5 sm:pr-20">
        <Eyebrow>Model preview</Eyebrow>
        <h2
          id="model-preview-fallback-title"
          className="mt-2.5 break-words font-display text-[1.6rem] font-normal leading-tight tracking-[-0.025em] text-charcoal sm:text-[1.9rem]"
        >
          {model.name}
        </h2>
      </div>
      <div className="flex h-[min(58svh,34rem)] min-h-[16rem] items-center justify-center bg-[#e9e0d2] p-4">
        {loading ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center gap-3 rounded-2xl border border-charcoal/10 bg-cream/95 px-6 py-5 text-center shadow-[0_20px_50px_-30px_rgba(36,33,29,0.5)]"
          >
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.76rem] font-semibold text-charcoal">
              Preparing preview&hellip;
            </p>
          </div>
        ) : (
          <div
            role="alert"
            className="w-full max-w-[24rem] rounded-2xl border border-charcoal/10 bg-cream p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.55)] sm:p-7"
          >
            <span
              className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Model preview
            </p>
            <h3 className="mt-2.5 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
              The preview couldn&rsquo;t open.
            </h3>
            <p className="mt-3 text-[0.84rem] leading-relaxed text-taupe">
              We couldn&rsquo;t load the preview tools just now. Your model is safe in your
              library.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-espresso bg-espresso px-4 font-sans text-[0.76rem] font-semibold text-ivory transition-all duration-200 hover:border-terracotta hover:bg-terracotta"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-4 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

function EmptyModels({ onUpload, maxUploadBytes }) {
  return (
    <div
      className="grid overflow-hidden rounded-2xl border border-charcoal/10 bg-parchment lg:grid-cols-12"
      data-testid="models-empty"
    >
      <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7 lg:p-14">
        <Eyebrow>An empty shelf</Eyebrow>
        <h3 className="mt-5 max-w-xl font-display text-[clamp(2rem,3.6vw,3.15rem)] font-light leading-[1.02] tracking-[-0.035em] text-charcoal">
          Your first custom piece <span className="italic text-terracotta">starts here.</span>
        </h3>
        <p className="mt-5 max-w-lg text-[0.94rem] leading-[1.8] text-taupe">
          Upload a self-contained <span className="font-medium text-charcoal">.glb</span> or{" "}
          <span className="font-medium text-charcoal">.gltf</span> model
          {Number.isFinite(maxUploadBytes) ? ` up to ${formatBytes(maxUploadBytes)}` : ""}. Keep
          its buffers and textures embedded in the file, and it will appear here ready to preview
          from every angle.
        </p>
        <p className="mt-3 max-w-lg text-[0.88rem] leading-[1.75] text-taupe">
          Models are private to your studio. Rename them, revisit them, or remove them whenever
          you like.
        </p>
        <div className="mt-8">
          <Button onClick={onUpload} icon={<UploadIcon className="h-4 w-4" />}>
            Upload your first model
          </Button>
        </div>
      </div>
      <div className="relative flex min-h-[15rem] items-center justify-center overflow-hidden border-t border-charcoal/10 bg-cream p-8 lg:col-span-5 lg:min-h-full lg:border-l lg:border-t-0">
        <div className="paper-grid absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="relative flex h-36 w-36 items-center justify-center rounded-3xl border border-charcoal/10 bg-parchment shadow-[0_28px_60px_-38px_rgba(36,33,29,0.65)]">
          <CubeIcon className="h-14 w-14 text-charcoal/45" />
          <span
            className="absolute left-3 top-3 h-3 w-3 border-l border-t border-terracotta/70"
            aria-hidden="true"
          />
          <span
            className="absolute bottom-3 right-3 h-3 w-3 border-b border-r border-terracotta/70"
            aria-hidden="true"
          />
        </div>
        <p className="absolute bottom-5 left-5 rounded-full border border-charcoal/10 bg-cream/90 px-3 py-1 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-taupe">
          Private to your studio
        </p>
      </div>
    </div>
  );
}

function ModelLibrarySkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" data-testid="models-loading">
      <span className="sr-only">Loading your models&hellip;</span>
      <div className="overflow-hidden rounded-2xl border border-charcoal/10 bg-cream" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className={`px-5 py-6 ${item > 0 ? "border-t border-charcoal/8" : ""}`}
          >
            <div className="grid gap-5 md:grid-cols-12 md:items-center">
              <div className="flex items-center gap-4 md:col-span-1">
                <div className="h-3 w-5 animate-pulse rounded bg-charcoal/10" />
                <div className="h-14 w-14 animate-pulse rounded-xl bg-parchment" />
              </div>
              <div className="space-y-2.5 md:col-span-5">
                <div className="h-6 w-2/3 animate-pulse rounded bg-charcoal/10" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-charcoal/10" />
              </div>
              <div className="flex gap-6 md:col-span-3">
                <div className="h-8 w-14 animate-pulse rounded bg-charcoal/10" />
                <div className="h-8 w-16 animate-pulse rounded bg-charcoal/10" />
                <div className="h-8 w-24 animate-pulse rounded bg-charcoal/10" />
              </div>
              <div className="flex gap-2 md:col-span-3 md:justify-end">
                <div className="h-9 w-20 animate-pulse rounded-xl bg-charcoal/10" />
                <div className="h-9 w-20 animate-pulse rounded-xl bg-charcoal/10" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MyModelsPage() {
  const [models, setModels] = useState([]);
  const [limits, setLimits] = useState(null);
  const [usage, setUsage] = useState({ modelCount: 0, totalBytes: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewModel, setPreviewModel] = useState(null);
  const [previewReloadKey, setPreviewReloadKey] = useState(0);
  const [renamingModel, setRenamingModel] = useState(null);
  const [deletingModel, setDeletingModel] = useState(null);
  const [notice, setNotice] = useState("");

  const LazyModelPreviewDialog = useMemo(
    () => lazy(() => import("../components/models/ModelPreviewDialog")),
    // Recreate the lazy wrapper after a failed chunk load so Retry re-imports it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [previewReloadKey],
  );

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");

    modelsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setModels(Array.isArray(data.models) ? data.models : []);
        setLimits(data.limits ?? null);
        setUsage(
          data.usage ?? {
            modelCount: 0,
            totalBytes: 0,
          },
        );
        setLoading(false);
      })
      .catch((requestError) => {
        if (cancelled) return;
        if (requestError?.status !== 401) {
          setError(requestError?.message || "We couldn't load your models just now.");
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const visibleModels = useMemo(() => {
    if (!normalizedQuery) return models;
    return models.filter((model) => model.name.toLowerCase().includes(normalizedQuery));
  }, [models, normalizedQuery]);

  const usageLabel = loading
    ? null
    : models.length === 0
      ? "No models yet"
      : `${usage.modelCount} ${usage.modelCount === 1 ? "model" : "models"} \u00b7 ${formatBytes(
          usage.totalBytes,
        )}${
          limits ? ` of ${formatBytes(limits.maxStorageBytes)} used` : ""
        }`;

  const handleUploaded = (model) => {
    setModels((current) => [model, ...current.filter((item) => item.id !== model.id)]);
    setUsage((current) => ({
      modelCount: current.modelCount + 1,
      totalBytes: current.totalBytes + model.sizeBytes,
    }));
    setNotice("Model uploaded to your library.");
  };

  const handleRenamed = (updated) => {
    setModels((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
    if (previewModel?.id === updated.id) setPreviewModel(updated);
    setRenamingModel(null);
    setNotice("Model renamed.");
  };

  const handleDeleted = (deleted) => {
    setModels((current) => current.filter((item) => item.id !== deleted.id));
    setUsage((current) => ({
      modelCount: Math.max(0, current.modelCount - 1),
      totalBytes: Math.max(0, current.totalBytes - deleted.sizeBytes),
    }));
    if (previewModel?.id === deleted.id) setPreviewModel(null);
    setDeletingModel(null);
    setNotice("Model deleted.");
  };

  const closePreview = () => setPreviewModel(null);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <DashboardNavbar />

      <main id="main-content" className="bg-ivory">
        <section className="border-b border-charcoal/8 bg-ivory" aria-labelledby="models-title">
          <div className="mx-auto max-w-[90rem] px-6 pb-12 pt-12 sm:px-8 sm:pb-14 sm:pt-16 lg:px-10 lg:pb-16 lg:pt-20">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <Eyebrow>Your studio</Eyebrow>
                <h1
                  id="models-title"
                  className="mt-5 max-w-4xl font-display text-[clamp(2.65rem,5.6vw,4.8rem)] font-light leading-[0.95] tracking-[-0.04em] text-charcoal"
                >
                  My <span className="italic text-terracotta">Models.</span>
                </h1>
                <p className="mt-6 max-w-2xl text-[0.96rem] leading-[1.8] text-taupe">
                  A private library for the 3D pieces you bring. Upload a self-contained{" "}
                  <span className="font-medium text-charcoal">.glb</span> or{" "}
                  <span className="font-medium text-charcoal">.gltf</span> file, preview every
                  angle, and keep it ready for the rooms you&rsquo;re shaping.
                </p>
              </div>

              <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
                <Button
                  onClick={() => setUploadOpen(true)}
                  icon={<PlusIcon className="h-4 w-4" />}
                  className="w-full sm:w-auto"
                  data-testid="open-upload-dialog"
                >
                  Upload Model
                </Button>
                {usageLabel && (
                  <p
                    className="inline-flex items-center gap-2 rounded-full border border-charcoal/10 bg-cream px-3 py-1.5 font-sans text-[0.74rem] font-medium text-taupe"
                    data-testid="model-usage"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-olive" aria-hidden="true" />
                    {usageLabel}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section
          id="library"
          className="bg-ivory py-12 sm:py-14 lg:py-16"
          aria-labelledby="model-library-title"
        >
          <div className="mx-auto max-w-[90rem] px-6 sm:px-8 lg:px-10">
            <div className="flex flex-col gap-5 pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <Eyebrow>Personal collection</Eyebrow>
                <h2
                  id="model-library-title"
                  className="mt-3 font-display text-[clamp(1.9rem,3vw,2.65rem)] font-normal leading-none tracking-[-0.03em] text-charcoal"
                >
                  My Models
                </h2>
              </div>

              {!loading && !error && models.length > 0 && (
                <div className="w-full sm:w-80">
                  <label htmlFor="model-search" className="sr-only">
                    Search models
                  </label>
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-taupe" />
                    <input
                      id="model-search"
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search by name"
                      autoComplete="off"
                      aria-label="Search models by name"
                      className="h-10 w-full rounded-xl border border-charcoal/12 bg-cream pl-9 pr-9 font-sans text-[0.84rem] text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 placeholder:text-charcoal/35 hover:border-charcoal/25 focus:border-terracotta focus:outline-none focus:ring-4 focus:ring-terracotta/10"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery("")}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
                      >
                        <CloseIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {notice && (
              <div
                role="status"
                data-testid="model-library-notice"
                className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-charcoal/10 bg-espresso px-4 py-3 text-ivory shadow-[0_14px_30px_-22px_rgba(39,34,29,0.7)]"
              >
                <p className="flex items-center gap-2.5 text-[0.84rem] leading-relaxed">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
                  {notice}
                </p>
                <button
                  type="button"
                  onClick={() => setNotice("")}
                  className="shrink-0 rounded-full border border-ivory/25 px-3 py-1 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-ivory/85 transition-colors hover:border-ivory/60 hover:text-ivory"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="mt-2">
              {loading ? (
                <ModelLibrarySkeleton />
              ) : error ? (
                <div
                  className="rounded-2xl border border-charcoal/10 bg-parchment p-8 sm:p-12"
                  data-testid="models-error"
                >
                  <Eyebrow>Library unavailable</Eyebrow>
                  <h3 className="mt-4 max-w-lg font-display text-[clamp(1.9rem,3vw,2.6rem)] font-normal leading-[1.05] tracking-[-0.03em] text-charcoal">
                    We couldn&rsquo;t open your models.
                  </h3>
                  <p className="mt-4 max-w-md text-[0.92rem] leading-[1.8] text-taupe">{error}</p>
                  <div className="mt-7">
                    <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>
                      Try again
                    </Button>
                  </div>
                </div>
              ) : models.length === 0 ? (
                <EmptyModels
                  onUpload={() => setUploadOpen(true)}
                  maxUploadBytes={limits?.maxUploadBytes ?? null}
                />
              ) : visibleModels.length === 0 ? (
                <div
                  className="rounded-2xl border border-charcoal/10 bg-parchment p-8 sm:p-10"
                  data-testid="models-no-results"
                >
                  <Eyebrow>No matches</Eyebrow>
                  <h3 className="mt-4 max-w-xl font-display text-[clamp(1.8rem,3vw,2.5rem)] font-normal leading-[1.06] tracking-[-0.03em] text-charcoal">
                    No models match{" "}
                    <span className="italic text-terracotta">&ldquo;{deferredQuery.trim()}&rdquo;</span>
                  </h3>
                  <p className="mt-3 max-w-md text-[0.9rem] leading-[1.75] text-taupe">
                    Try a different name, or clear the search to see your full library.
                  </p>
                  <div className="mt-6">
                    <Button variant="outline" onClick={() => setQuery("")}>
                      Clear search
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className="overflow-hidden rounded-2xl border border-charcoal/10 bg-cream"
                  data-testid="model-list"
                >
                  {visibleModels.map((model, index) => (
                    <article
                      key={model.id}
                      className={`px-4 py-5 transition-colors duration-200 hover:bg-parchment/45 sm:px-5 sm:py-6 ${
                        index > 0 ? "border-t border-charcoal/8" : ""
                      }`}
                      data-testid="model-row"
                      data-model-id={model.id}
                      data-model-name={model.name}
                    >
                      <div className="grid gap-5 md:grid-cols-12 md:items-center">
                        <div className="flex items-center gap-3 md:col-span-1 md:flex-col md:items-start md:gap-2.5">
                          <span className="font-sans text-[0.68rem] font-semibold tabular-nums text-taupe/80">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span
                            className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-charcoal/10 bg-parchment"
                            aria-hidden="true"
                          >
                            <span className="paper-grid absolute inset-0 opacity-70" />
                            <span className="relative font-display text-[0.95rem] italic text-charcoal/70">
                              {model.format === "glb" ? "GLB" : "glTF"}
                            </span>
                          </span>
                        </div>

                        <div className="min-w-0 md:col-span-5">
                          <h3
                            className="break-words font-display text-[1.35rem] font-normal leading-tight tracking-[-0.02em] text-charcoal"
                            data-testid="model-name"
                          >
                            {model.name}
                          </h3>
                          <p
                            className="mt-1.5 truncate font-sans text-[0.76rem] text-taupe"
                            title={model.originalFilename}
                            data-testid="model-filename"
                          >
                            {model.originalFilename}
                          </p>
                        </div>

                        <dl className="flex flex-wrap gap-x-6 gap-y-3 md:col-span-3">
                          <div>
                            <dt className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-taupe/80">
                              Format
                            </dt>
                            <dd className="mt-1 inline-flex rounded-md bg-linen px-2 py-0.5 font-sans text-[0.74rem] font-semibold text-charcoal">
                              {model.format.toUpperCase()}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-taupe/80">
                              Size
                            </dt>
                            <dd className="mt-1 font-sans text-[0.78rem] font-medium text-charcoal">
                              {formatBytes(model.sizeBytes)}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-taupe/80">
                              Uploaded
                            </dt>
                            <dd className="mt-1 font-sans text-[0.78rem] font-medium text-charcoal">
                              {formatDate(model.createdAt)}
                            </dd>
                          </div>
                        </dl>

                        <div className="flex flex-wrap items-center gap-2 md:col-span-3 md:justify-end">
                          <button
                            type="button"
                            onClick={() => setPreviewModel(model)}
                            className={PREVIEW_BUTTON}
                            aria-label={`Preview ${model.name}`}
                            data-testid="model-preview-button"
                          >
                            <EyeIcon className="h-3.5 w-3.5" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingModel(model)}
                            className={ROW_BUTTON}
                            aria-label={`Rename ${model.name}`}
                            data-testid="model-rename-button"
                          >
                            <PencilIcon className="h-3.5 w-3.5" />
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingModel(model)}
                            className={DANGER_BUTTON}
                            aria-label={`Delete ${model.name}`}
                            data-testid="model-delete-button"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <StudioFooter />

      {uploadOpen && (
        <UploadModelDialog
          limits={limits}
          usage={usage}
          onClose={() => setUploadOpen(false)}
          onUploaded={handleUploaded}
          onPreview={(model) => setPreviewModel(model)}
        />
      )}

      {renamingModel && (
        <RenameModelDialog
          model={renamingModel}
          onClose={() => setRenamingModel(null)}
          onRenamed={handleRenamed}
        />
      )}

      {deletingModel && (
        <DeleteModelDialog
          model={deletingModel}
          onClose={() => setDeletingModel(null)}
          onDeleted={handleDeleted}
        />
      )}

      {previewModel && (
        <PreviewDialogBoundary
          key={`${previewModel.id}-${previewReloadKey}`}
          fallback={
            <PreviewFallbackDialog
              model={previewModel}
              onRetry={() => setPreviewReloadKey((key) => key + 1)}
              onClose={closePreview}
            />
          }
        >
          <Suspense
            fallback={
              <PreviewFallbackDialog model={previewModel} loading onClose={closePreview} />
            }
          >
            <LazyModelPreviewDialog model={previewModel} onClose={closePreview} />
          </Suspense>
        </PreviewDialogBoundary>
      )}
    </>
  );
}
