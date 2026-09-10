export default function AdminLoading() {
  return (
    <div className="space-y-8 animate-pulse" dir="rtl">
      {/* Top Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-surface-hover rounded-xl" />
          <div className="h-4 w-80 bg-surface-hover/70 rounded-lg" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-10 w-28 bg-surface-hover rounded-xl" />
          <div className="h-10 w-36 bg-surface-hover rounded-xl" />
        </div>
      </div>

      {/* KPI Cards skeleton (4 cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-surface border border-border-ui rounded-2xl p-5 space-y-3">
            <div className="flex justify-between items-start">
              <div className="h-4 w-24 bg-surface-hover rounded-md" />
              <div className="w-10 h-10 rounded-xl bg-surface-hover" />
            </div>
            <div className="h-8 w-32 bg-surface-hover rounded-lg" />
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div className="bg-surface border border-border-ui rounded-2xl overflow-hidden p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-6 w-44 bg-surface-hover rounded-lg" />
          <div className="h-9 w-64 bg-surface-hover rounded-xl" />
        </div>
        <div className="space-y-3 pt-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 w-full bg-surface-hover/50 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
