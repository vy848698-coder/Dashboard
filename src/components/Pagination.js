"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZES = [10, 20, 50, 100];

// Slices `rows` into pages. Pass `resetKey` (e.g. the active filters + search
// text) so changing it jumps back to page 1. The page is clamped, so a list
// that shrinks under a live refresh never leaves you on an empty page.
export function usePagination(rows, resetKey = "", initialSize = PAGE_SIZES[0]) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);

  useEffect(() => {
    setPage(1);
  }, [resetKey, pageSize]);

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * pageSize;

  return {
    pageRows: rows.slice(start, start + pageSize),
    page: current,
    pageCount,
    pageSize,
    total,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + pageSize, total),
    setPage,
    setPageSize,
  };
}

// Page numbers to show, with "…" gaps: 1 … 4 5 6 … 12
function pageList(page, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= pageCount - 2) [pageCount - 1, pageCount - 2, pageCount - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

const navBtn =
  "w-9 h-9 inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white";

// Table footer: "Rows per page" selector, "Showing x–y of z" and page buttons.
// Spread the object returned by usePagination() into it.
export default function Pagination({ page, pageCount, pageSize, total, from, to, setPage, setPageSize, label = "entries" }) {
  if (total === 0) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 text-sm text-gray-500">
      <div className="flex items-center gap-4 flex-wrap">
        <label className="flex items-center gap-2">
          Rows per page
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="px-2 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span>
          Showing <span className="font-medium text-gray-700">{from}–{to}</span> of{" "}
          <span className="font-medium text-gray-700">{total}</span> {label}
        </span>
      </div>

      {pageCount > 1 && (
        <nav className="flex items-center gap-1.5" aria-label="Pagination">
          <button onClick={() => setPage(page - 1)} disabled={page === 1} className={navBtn} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          {pageList(page, pageCount).map((p) =>
            typeof p === "string" ? (
              <span key={p} className="px-1 text-gray-400">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => setPage(p)}
                aria-current={p === page ? "page" : undefined}
                className={`min-w-9 h-9 px-2 rounded-lg text-sm font-medium transition-colors ${
                  p === page
                    ? "bg-brand-600 text-white"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                {p}
              </button>
            )
          )}
          <button onClick={() => setPage(page + 1)} disabled={page === pageCount} className={navBtn} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
