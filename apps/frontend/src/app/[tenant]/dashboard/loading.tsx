export default function DashboardLoading() {
  return (
    <div className="space-y-8 animate-pulse" dir="rtl">
      {/* Top Header skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-6 border-b border-border-ui">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-surface-hover rounded-md" />
          <div className="h-4 w-72 bg-surface-hover/70 rounded-md" />
        </div>
        <div className="h-10 w-32 bg-surface-hover rounded-md" />
      </div>

      {/* Ruled Metric-strip skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y divide-border-ui sm:divide-y-0 sm:divide-x sm:divide-x-reverse border-y border-border-ui py-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="px-5 py-3 space-y-2">
            <div className="h-4 w-20 bg-surface-hover rounded-md" />
            <div className="h-8 w-28 bg-surface-hover rounded-md" />
            <div className="h-3 w-16 bg-surface-hover/60 rounded-md" />
          </div>
        ))}
      </div>

      {/* Content / Table row skeleton */}
      <div className="space-y-3">
        <div className="h-5 w-36 bg-surface-hover rounded-md" />
        <div className="border border-border-ui rounded-xl overflow-hidden divide-y divide-border-ui">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 bg-surface-hover rounded-full" />
                <div className="space-y-1.5">
                  <div className="h-4 w-36 bg-surface-hover rounded-md" />
                  <div className="h-3 w-24 bg-surface-hover/70 rounded-md" />
                </div>
              </div>
              <div className="h-6 w-16 bg-surface-hover rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
