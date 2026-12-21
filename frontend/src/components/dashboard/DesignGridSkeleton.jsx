export default function DesignGridSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading your designs…</span>
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="overflow-hidden rounded-[1.4rem] border border-charcoal/10 bg-cream shadow-soft"
          >
            <div className="aspect-[4/3] animate-pulse border-b border-charcoal/10 bg-parchment" />
            <div className="space-y-3 p-5 sm:p-6">
              <div className="h-7 w-2/3 animate-pulse rounded-lg bg-charcoal/10" />
              <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-charcoal/10" />
              <div className="mt-5 flex items-center justify-between border-t border-charcoal/10 pt-4">
                <div className="h-3.5 w-24 animate-pulse rounded-full bg-charcoal/10" />
                <div className="h-7 w-16 animate-pulse rounded-lg bg-charcoal/10" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
