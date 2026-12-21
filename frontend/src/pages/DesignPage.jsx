import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { designsApi } from "../lib/api";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import RoomPlanArt from "../components/dashboard/RoomPlanArt";
import StudioFooter from "../components/layout/StudioFooter";
import Button from "../components/ui/Button";
import ButtonLink from "../components/ui/ButtonLink";
import Eyebrow from "../components/ui/Eyebrow";
import RoomEditor from "./RoomEditor";
import RoomSetupScreen from "./RoomSetupScreen";

export default function DesignPage() {
  const { id } = useParams();
  const [design, setDesign] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const requestId = id;

    setLoading(true);
    setError(null);
    setDesign(null);
    setLoadedId(null);

    designsApi
      .get(id)
      .then((data) => {
        if (cancelled) return;
        setDesign(data.design);
        setLoadedId(requestId);
        setLoading(false);
      })
      .catch((requestError) => {
        if (cancelled) return;
        if (requestError?.status !== 401) {
          setError({
            status: requestError?.status ?? 0,
            message:
              requestError?.status === 404
                ? "This design doesn't exist or isn't part of your studio."
                : requestError?.message || "We couldn't open this design just now.",
          });
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, reloadToken]);

  if (!loading && !error && design && loadedId === id) {
    if (!design.room) {
      return (
        <RoomSetupScreen
          designId={design.id}
          designName={design.name}
          onSaved={(updatedDesign) => setDesign(updatedDesign)}
        />
      );
    }

    return <RoomEditor key={design.id} design={design} />;
  }

  const showLoading = loading || (!error && loadedId !== id);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <DashboardNavbar />

      <main id="main-content" className="min-h-[calc(100svh-5rem)] bg-ivory">
        {showLoading ? (
          <div
            className="mx-auto max-w-[90rem] px-6 py-16 sm:px-8 lg:px-10 lg:py-20"
            role="status"
            aria-live="polite"
          >
            <span className="sr-only">Loading design…</span>
            <div className="space-y-5" aria-hidden="true">
              <div className="h-3 w-28 animate-pulse rounded-full bg-charcoal/10" />
              <div className="h-16 w-2/3 max-w-xl animate-pulse rounded-2xl bg-charcoal/10" />
              <div className="h-3 w-52 animate-pulse rounded-full bg-charcoal/10" />
              <div className="mt-10 h-[28rem] w-full animate-pulse rounded-2xl border border-charcoal/8 bg-parchment" />
            </div>
          </div>
        ) : error ? (
          <div className="mx-auto max-w-[90rem] px-6 py-16 sm:px-8 lg:px-10 lg:py-24">
            <div className="max-w-2xl">
              <Eyebrow>{error.status === 404 ? "Design not found" : "Something went wrong"}</Eyebrow>
              <h1 className="mt-6 font-display text-[clamp(2.6rem,5.4vw,4.6rem)] font-light leading-[0.95] tracking-[-0.045em] text-charcoal">
                {error.status === 404 ? (
                  <>
                    This room isn&rsquo;t <span className="italic text-terracotta">here.</span>
                  </>
                ) : (
                  <>
                    We couldn&rsquo;t open <span className="italic text-terracotta">this design.</span>
                  </>
                )}
              </h1>
              <p className="mt-6 max-w-md text-[0.96rem] leading-[1.8] text-taupe">{error.message}</p>
              <div className="mt-9 flex flex-wrap items-center gap-5">
                <ButtonLink to="/dashboard" variant="dark">
                  Back to dashboard
                </ButtonLink>
                {error.status !== 404 && (
                  <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>
                    Try again
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <section
            className="mx-auto max-w-[90rem] px-6 py-12 sm:px-8 lg:px-10 lg:py-16"
            aria-labelledby="editor-placeholder-title"
          >
            <div className="relative overflow-hidden rounded-2xl border border-charcoal/10 bg-parchment">
              <div className="paper-grid absolute inset-0 opacity-80" aria-hidden="true" />
              <RoomPlanArt
                className="pointer-events-none absolute inset-0 h-full w-full p-8 text-charcoal opacity-25 sm:p-14"
              />
              <div className="relative flex min-h-[29rem] flex-col items-center justify-center px-6 py-20 text-center">
                <h2
                  id="editor-placeholder-title"
                  className="max-w-2xl font-display text-[clamp(2rem,3.6vw,3.15rem)] font-light leading-[1.03] tracking-[-0.035em] text-charcoal"
                >
                  This room isn&rsquo;t <span className="italic text-terracotta">ready yet.</span>
                </h2>
                <div className="mt-8">
                  <ButtonLink to="/dashboard" variant="dark">
                    Back to dashboard
                  </ButtonLink>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <StudioFooter />
    </>
  );
}
