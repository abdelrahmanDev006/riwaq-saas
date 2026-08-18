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
    <div className="flex items-center justify-center gap-1.5 pt-6">
      <button
        onClick={() => onPageChange(meta.page - 1)}
        disabled={meta.page <= 1}
        className="px-3 py-2 rounded-xl text-xs font-bold border border-border-ui hover:bg-surface-hover disabled:opacity-30 transition-colors"
      >
        السابق
      </button>
      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`dots-${i}`} className="px-2 text-muted text-xs">...</span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`w-9 h-9 rounded-xl text-xs font-bold transition-all ${
              p === meta.page
                ? "gradient-primary text-white shadow-md shadow-primary-500/20"
                : "border border-border-ui hover:bg-surface-hover"
            }`}
          >
            {p}
          </button>
        )
      )}
      <button
        onClick={() => onPageChange(meta.page + 1)}
        disabled={meta.page >= totalPages}
        className="px-3 py-2 rounded-xl text-xs font-bold border border-border-ui hover:bg-surface-hover disabled:opacity-30 transition-colors"
      >
        التالي
      </button>
    </div>
  );
}