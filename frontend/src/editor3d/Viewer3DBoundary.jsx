import { Component, Fragment } from "react";

function ViewerOverlayCard({
  badge,
  title,
  children,
  onRetry,
  onReturnTo2D,
  retryLabel = "Retry 3D preview",
  testId,
  role = "alert",
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2]/92 p-4 sm:p-8"
      data-testid={testId}
    >
      <div
        role={role}
        className="w-full max-w-[22rem] rounded-2xl border border-charcoal/10 bg-cream p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.55)] sm:p-7"
      >
        <span
          className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta"
          aria-hidden="true"
        />
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          {badge}
        </p>
        <h2 className="mt-2.5 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
          {title}
        </h2>
        <div className="mt-3 text-[0.84rem] leading-[1.65] text-taupe">
          {children}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-espresso bg-espresso px-4 font-sans text-[0.76rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta"
            >
              {retryLabel}
            </button>
          )}
          {onReturnTo2D && (
            <button
              type="button"
              onClick={onReturnTo2D}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-charcoal/15 bg-cream px-4 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white"
            >
              Return to 2D View
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Viewer3DLoading({ onReturnTo2D }) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2] p-4"
      data-testid="viewer3d-loading"
    >
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-3 rounded-2xl border border-charcoal/10 bg-cream/95 px-7 py-6 text-center shadow-[0_20px_50px_-30px_rgba(36,33,29,0.5)]"
      >
        <span
          className="h-5 w-5 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
          aria-hidden="true"
        />
        <p className="font-sans text-[0.74rem] font-semibold uppercase tracking-[0.14em] text-charcoal">
          Preparing 3D preview…
        </p>
        {onReturnTo2D && (
          <button
            type="button"
            onClick={onReturnTo2D}
            className="font-sans text-[0.74rem] font-semibold text-terracotta underline decoration-terracotta/30 underline-offset-4 transition-colors duration-200 hover:text-charcoal"
          >
            Return to 2D View
          </button>
        )}
      </div>
    </div>
  );
}

export function Viewer3DErrorCard({
  title = "3D preview hit a snag",
  message = "Something went wrong while building the 3D view. Your design is safe in 2D View.",
  badge = "3D preview",
  onRetry,
  onReturnTo2D,
  retryLabel = "Retry 3D preview",
  testId = "viewer3d-error-card",
  state,
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2] p-4 sm:p-8"
      data-viewer-state={state}
    >
      <ViewerOverlayCard
        badge={badge}
        title={title}
        onRetry={onRetry}
        onReturnTo2D={onReturnTo2D}
        retryLabel={retryLabel}
        testId={testId}
      >
        <p>{message}</p>
      </ViewerOverlayCard>
    </div>
  );
}

export default class Viewer3DBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, resetKey: 0 };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // The error card is the user-facing surface; keep diagnostics in the console.
    console.error("3D preview error:", error, info);
  }

  handleRetry() {
    this.props.onRetry?.();
    this.setState((state) => ({
      error: null,
      resetKey: state.resetKey + 1,
    }));
  }

  render() {
    if (this.state.error) {
      return (
        <Viewer3DErrorCard
          state="error"
          onRetry={this.handleRetry}
          onReturnTo2D={this.props.onReturnTo2D}
        />
      );
    }
    return <Fragment key={this.state.resetKey}>{this.props.children}</Fragment>;
  }
}
