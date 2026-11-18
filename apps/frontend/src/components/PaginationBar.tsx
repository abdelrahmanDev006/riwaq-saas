"use client";

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

export default function PaginationBar({ meta, onPageChange }: PaginationProps) {
  const totalPages = Math.ceil(meta.total / meta.limit);
  if (totalPages <= 1) return null;

  const pages: (number | "...")[] = [];
  const maxVisible = 5;
  let start = Math.max(1, meta.page - Math.floor(maxVisible / 2));
  const end = Math.min(totalPages, start + maxVisible - 1);
  if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);

  if (start > 1) pages.push(1);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push("...");
  if (end < totalPages) pages.push(totalPages);

  return (
    <nav
      className="mt-6 flex flex-wrap items-center justify-center gap-1.5 border-t border-border-ui pt-4"
      aria-label="التنقل بين الصفحات"
    >
      <button
        type="button"
        onClick={() => onPageChange(meta.page - 1)}
        disabled={meta.page <= 1}
        className="min-h-11 min-w-11 shrink-0 rounded-lg border border-border-ui px-3 py-2 text-xs font-bold text-foreground transition-colors duration-150 hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-40"
      >
        السابق
      </button>
      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`dots-${i}`} aria-hidden="true" className="px-2 text-xs text-muted">...</span>
        ) : (
          <button
            type="button"
            key={p}
            onClick={() => onPageChange(p)}
            aria-label={`الصفحة ${p}`}
            aria-current={p === meta.page ? "page" : undefined}
            className={`h-11 w-11 min-h-11 min-w-11 shrink-0 rounded-lg border text-xs font-bold transition-colors duration-150 ${
              p === meta.page
                ? "border-primary-600 bg-primary-600 text-white"
                : "border-border-ui text-foreground hover:bg-surface-hover"
            }`}
          >
            {p}
          </button>
        )
      )}
      <button
        type="button"
        onClick={() => onPageChange(meta.page + 1)}
        disabled={meta.page >= totalPages}
        className="min-h-11 min-w-11 shrink-0 rounded-lg border border-border-ui px-3 py-2 text-xs font-bold text-foreground transition-colors duration-150 hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-40"
      >
        التالي
      </button>
    </nav>
  );
}
