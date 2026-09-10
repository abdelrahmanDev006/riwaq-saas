export default function DashboardLoading() {
  return (
    <div className="p-6 md:p-8 space-y-6 animate-pulse" dir="rtl">
      {/* Top Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 bg-surface-hover rounded-xl" />
          <div className="h-4 w-72 bg-surface-hover/70 rounded-lg" />
        </div>
        <div className="h-10 w-32 bg-surface-hover rounded-xl" />
      </div>

      {/* KPI Cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-surface border border-border-ui rounded-2xl p-5 space-y-3">
            <div className="h-4 w-20 bg-surface-hover rounded-md" />
            <div className="h-8 w-28 bg-surface-hover rounded-lg" />
          </div>
        ))}
      </div>

      {/* Content skeleton */}
      <div className="h-96 bg-surface border border-border-ui rounded-3xl p-6 space-y-4">
        <div className="h-6 w-40 bg-surface-hover rounded-lg" />
        <div className="h-72 w-full bg-surface-hover/50 rounded-2xl" />
      </div>
    </div>
  );
}
