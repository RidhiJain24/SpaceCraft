import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { designsApi } from "../lib/api";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import CreateDesignDialog from "../components/dashboard/CreateDesignDialog";
import DeleteDesignDialog from "../components/dashboard/DeleteDesignDialog";
import DesignCard from "../components/dashboard/DesignCard";
import DesignGridSkeleton from "../components/dashboard/DesignGridSkeleton";
import EmptyDesigns from "../components/dashboard/EmptyDesigns";
import StudioFooter from "../components/layout/StudioFooter";
import Button from "../components/ui/Button";
import Eyebrow from "../components/ui/Eyebrow";
import {
  ArrowUpRight,
  CubeIcon,
  FolderIcon,
  PlusIcon,
  SofaIcon,
  SparklesIcon,
} from "../components/ui/Icons";

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingDesign, setDeletingDesign] = useState(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");

    designsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setDesigns(data.designs ?? []);
        setLoading(false);
      })
      .catch((requestError) => {
        if (cancelled) return;
        if (requestError?.status !== 401) {
          setError(requestError?.message || "We couldn't load your designs just now.");
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (loading || error || location.hash !== "#designs") return undefined;

    const timer = window.setTimeout(() => {
      const target = document.getElementById("designs");
      if (!target) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }, 60);

    return () => window.clearTimeout(timer);
  }, [loading, error, location.hash, location.key]);

  const handleCreated = (design) => {
    setCreateOpen(false);
    navigate(`/designs/${design.id}`);
  };

  const handleDeleted = (design) => {
    setDesigns((current) => current.filter((item) => item.id !== design.id));
    setDeletingDesign(null);
  };

  const designCountLabel = loading
    ? null
    : designs.length === 0
      ? "No designs yet"
      : `${designs.length} ${designs.length === 1 ? "design" : "designs"} saved`;

  const roomCount = designs.filter((design) => design.room).length;
  const pieceCount = designs.reduce(
    (total, design) => total + (Array.isArray(design.furniture) ? design.furniture.length : 0),
    0,
  );
  const statValue = (value) => (loading ? "—" : value);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <DashboardNavbar />

      <main id="main-content">
        <section
          className="relative overflow-hidden border-b border-charcoal/10 bg-ivory"
          aria-labelledby="welcome-title"
        >
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_30rem_at_15%_0%,rgba(214,191,162,0.28),transparent_70%),radial-gradient(40rem_26rem_at_100%_100%,rgba(180,83,50,0.08),transparent_70%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-[90rem] px-6 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
              <div className="flex flex-col justify-center lg:col-span-7">
                <Eyebrow>Your studio</Eyebrow>
                <h1
                  id="welcome-title"
                  className="mt-5 max-w-3xl break-words font-display text-[clamp(2.65rem,5.4vw,4.75rem)] font-light leading-[0.96] tracking-[-0.04em] text-charcoal"
                >
                  Welcome in,
                  <br />
                  <span className="italic text-terracotta">{user?.name}.</span>
                </h1>
                <p className="mt-6 max-w-xl text-[0.98rem] leading-[1.8] text-taupe">
                  Your rooms live here — named, saved and ready whenever the next idea starts taking
                  shape.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    onClick={() => setCreateOpen(true)}
                    icon={<PlusIcon className="h-4 w-4" />}
                    className="w-full sm:w-auto"
                  >
                    Create New Design
                  </Button>
                  <Link
                    to="/floor-plans"
                    data-testid="dashboard-open-floor-plans"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-charcoal/15 bg-cream px-5 font-sans text-[0.8rem] font-semibold text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.04)] transition-all duration-200 hover:border-charcoal/35 hover:bg-white sm:w-auto"
                  >
                    <CubeIcon className="h-4 w-4" />
                    Floor Plans
                  </Link>
                </div>

                <p className="mt-4 flex items-start gap-2 text-[0.82rem] leading-relaxed text-taupe">
                  <SparklesIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta" />
                  <span>
                    New here? Start with one room, or plan a whole floor and furnish each room from
                    there.
                  </span>
                </p>
              </div>

              <div className="relative overflow-hidden rounded-[1.75rem] bg-espresso p-6 text-ivory shadow-lift sm:p-7 lg:col-span-5">
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.12]"
                  aria-hidden="true"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #f8f4ee 1px, transparent 1px), linear-gradient(to bottom, #f8f4ee 1px, transparent 1px)",
                    backgroundSize: "2.2rem 2.2rem",
                  }}
                />
                <div
                  className="pointer-events-none absolute -right-4 -top-16 h-56 w-56 rounded-full border border-ivory/15"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -bottom-20 -left-2 h-48 w-48 rounded-full bg-terracotta/25 blur-3xl"
                  aria-hidden="true"
                />

                <div className="relative flex h-full flex-col">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-ivory/55">
                        Studio overview
                      </p>
                      <p className="mt-1.5 font-display text-[1.55rem] font-normal leading-tight tracking-[-0.02em]">
                        Your work so far
                      </p>
                    </div>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/15 bg-ivory/10 text-ivory">
                      <FolderIcon className="h-4.5 w-4.5" />
                    </span>
                  </div>

                  <dl className="mt-7 grid grid-cols-3 gap-3">
                    {[
                      { label: "Designs", value: statValue(designs.length) },
                      { label: roomCount === 1 ? "Room ready" : "Rooms ready", value: statValue(roomCount) },
                      { label: "Pieces placed", value: statValue(pieceCount) },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl border border-ivory/10 bg-ivory/[0.06] px-3 py-3.5"
                      >
                        <dd className="font-display text-[1.75rem] font-light leading-none text-ivory">
                          {stat.value}
                        </dd>
                        <dt className="mt-2 text-[0.7rem] leading-snug text-ivory/60">{stat.label}</dt>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-6 space-y-2 border-t border-ivory/12 pt-5">
                    <Link
                      to="/floor-plans"
                      className="group flex items-center justify-between gap-3 rounded-xl px-2 py-2 text-[0.86rem] font-medium text-ivory/85 transition-colors hover:bg-ivory/10 hover:text-ivory"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <CubeIcon className="h-4 w-4 text-clay" />
                        Plan a whole floor
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-ivory/45 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ivory" />
                    </Link>
                    <Link
                      to="/models"
                      className="group flex items-center justify-between gap-3 rounded-xl px-2 py-2 text-[0.86rem] font-medium text-ivory/85 transition-colors hover:bg-ivory/10 hover:text-ivory"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <SofaIcon className="h-4 w-4 text-clay" />
                        Browse custom models
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-ivory/45 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ivory" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="designs"
          className="section-anchor bg-ivory py-14 sm:py-18 lg:py-20"
          aria-labelledby="designs-title"
        >
          <div className="mx-auto max-w-[90rem] px-6 sm:px-8 lg:px-10">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Eyebrow>Your library</Eyebrow>
                <h2
                  id="designs-title"
                  className="mt-3.5 font-display text-[clamp(2.15rem,3.8vw,3.15rem)] font-light leading-none tracking-[-0.035em] text-charcoal"
                >
                  My Designs
                </h2>
                <p className="mt-3 max-w-lg text-[0.9rem] leading-relaxed text-taupe">
                  Each card previews the real room and furniture you have saved.
                </p>
              </div>
              {designCountLabel && (
                <p className="inline-flex w-fit items-center rounded-full border border-charcoal/10 bg-cream px-3.5 py-1.5 font-sans text-[0.76rem] font-semibold text-taupe">
                  {designCountLabel}
                </p>
              )}
            </div>

            <div className="mt-8">
              {loading ? (
                <DesignGridSkeleton />
              ) : error ? (
                <div className="surface-card bg-parchment p-8 sm:p-12">
                  <Eyebrow>Library unavailable</Eyebrow>
                  <h3 className="mt-5 max-w-lg font-display text-[clamp(1.9rem,3vw,2.6rem)] font-light leading-[1.05] tracking-[-0.03em] text-charcoal">
                    We couldn&rsquo;t open your designs.
                  </h3>
                  <p className="mt-4 max-w-md text-[0.94rem] leading-[1.8] text-taupe">{error}</p>
                  <div className="mt-7">
                    <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>
                      Try again
                    </Button>
                  </div>
                </div>
              ) : designs.length === 0 ? (
                <EmptyDesigns onCreate={() => setCreateOpen(true)} />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {designs.map((design, index) => (
                    <DesignCard
                      key={design.id}
                      design={design}
                      index={index}
                      onDelete={() => setDeletingDesign(design)}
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
        <CreateDesignDialog onClose={() => setCreateOpen(false)} onCreated={handleCreated} />
      )}
      {deletingDesign && (
        <DeleteDesignDialog
          design={deletingDesign}
          onClose={() => setDeletingDesign(null)}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}
