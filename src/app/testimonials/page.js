"use client";

import { useEffect, useRef, useState } from "react";
import {
  Plus, MoreVertical, Pencil, Eye, EyeOff, Trash2, ArrowUp, ArrowDown, Star, Building2,
  ExternalLink, Copy, Sparkles,
} from "lucide-react";
import DashboardShell, { useGlobalSearch } from "@/components/DashboardShell";
import TestimonialPanel from "@/components/TestimonialPanel";
import { useToast } from "@/components/Toast";
import {
  photoSrc, pageUrl, getTestimonials, addTestimonial, updateTestimonial,
  deleteTestimonial, toggleTestimonialHidden, moveTestimonial,
} from "@/data/testimonials";

const FILTERS = ["All", "Visible", "Hidden"];

function initials(name) {
  return (name || "?").split(/\s+/).filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function ReviewsContent() {
  const toast = useToast();
  const { query } = useGlobalSearch();
  const [placements, setPlacements] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("home");
  const [filter, setFilter] = useState("All");
  const [panel, setPanel] = useState({ open: false, editing: null, prefill: null });

  async function reload() {
    try {
      const data = await getTestimonials();
      setPlacements(data.placements);
      setItems(data.testimonials);
    } catch (e) {
      toast(e.message || "Couldn't load reviews from the server.", "error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Runs an API action, reloads, and shows a toast. Returns false on failure so
  // the edit panel stays open with the owner's input.
  async function run(fn, successMsg, type = "success") {
    try {
      await fn();
      await reload();
      if (successMsg) toast(successMsg, type);
      return true;
    } catch (e) {
      toast(e.message || "Something went wrong.", "error");
      return false;
    }
  }

  const byKey = Object.fromEntries(placements.map((p) => [p.key, p]));
  const label = (key) => (byKey[key] ? `${byKey[key].page} — ${byKey[key].section}` : key);

  function handleSubmit(payload) {
    if (panel.editing) {
      const moved = payload.placement !== panel.editing.placement;
      return run(
        () => updateTestimonial(panel.editing.id, payload),
        moved ? `Review moved to ${label(payload.placement)}.` : "Review updated — live on the website."
      ).then((ok) => {
        if (ok && moved) setTab(payload.placement);
        return ok;
      });
    }
    const n = payload.placements.length;
    return run(
      () => addTestimonial(payload),
      n > 1 ? `Review published on ${n} pages.` : "Review published — now on the website!"
    ).then((ok) => {
      if (ok && !payload.placements.includes(tab)) setTab(payload.placements[0]);
      return ok;
    });
  }

  function handleDelete(t) {
    if (!window.confirm(`Delete ${t.name}'s review from the ${label(t.placement)} section? This can't be undone.`)) return;
    run(() => deleteTestimonial(t.id), "Review deleted.", "info");
  }

  const q = query.trim().toLowerCase();
  const matches = (t) =>
    (filter === "All" || (filter === "Hidden" ? t.hidden : !t.hidden)) &&
    (!q || [t.name, t.role, t.message].some((v) => (v || "").toLowerCase().includes(q)));

  // While searching, show matching reviews from every page; otherwise the selected tab.
  const visiblePlacements = q ? placements : placements.filter((p) => p.key === tab);

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-6 pb-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reviews</h1>
          <p className="text-sm text-gray-500 mt-1">
            Every review on the website. Add, edit, reorder, hide, or delete them; changes go live immediately.
          </p>
        </div>
        <button
          onClick={() => setPanel({ open: true, editing: null, prefill: null })}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus size={18} />
          Add Review
        </button>
      </div>

      {/* Phones: one dropdown instead of seven stacked tabs */}
      <div className="mt-4 sm:hidden">
        <label className="block text-xs font-medium text-gray-500 mb-1">Page section</label>
        <select
          value={tab}
          onChange={(e) => setTab(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:border-brand-400 focus:ring-brand-100"
        >
          {placements.map((p) => {
            const all = items.filter((t) => t.placement === p.key);
            const hidden = all.filter((t) => t.hidden).length;
            return (
              <option key={p.key} value={p.key}>
                {p.page} — {p.section} ({all.length - hidden}{hidden ? ` + ${hidden} hidden` : ""})
              </option>
            );
          })}
        </select>
      </div>

      {/* Larger screens: tabs in a wrapping grid so they never widen the page */}
      <div className="mt-4 hidden sm:block">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
          {placements.map((p) => {
            const all = items.filter((t) => t.placement === p.key);
            const live = all.filter((t) => !t.hidden).length;
            const active = !q && tab === p.key;
            return (
              <button
                key={p.key}
                onClick={() => setTab(p.key)}
                title={`${p.page} — ${p.section}`}
                className={`min-w-0 text-left px-3.5 py-2 rounded-lg border text-sm transition-colors ${
                  active
                    ? "bg-brand-600 border-brand-600 text-white"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span className="block font-medium truncate">{p.page}</span>
                <span className={`block text-xs truncate ${active ? "text-brand-100" : "text-gray-400"}`}>
                  {p.section} · {live}
                  {all.length - live ? ` (+${all.length - live} hidden)` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-1.5 flex-wrap mt-3 mb-2">
        {FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === s ? "bg-gray-900 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {s}
          </button>
        ))}
        {q && <span className="text-xs text-gray-400 self-center ml-2">Searching all pages for “{query.trim()}”</span>}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
          {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        visiblePlacements.map((p) => {
          const all = items.filter((t) => t.placement === p.key);
          const shown = all.filter(matches);
          if (q && !shown.length) return null;
          return (
            <section key={p.key} className="mt-5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
                <h2 className="text-base font-semibold text-gray-900">
                  {p.page} <span className="text-gray-400 font-normal">— {p.section}</span>
                </h2>
                <a
                  href={pageUrl(p)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-brand-600 hover:underline inline-flex items-center gap-1"
                >
                  View on website <ExternalLink size={11} />
                </a>
                {!q && (
                  <span className="text-xs text-gray-400">Shown in this order on the page.</span>
                )}
              </div>
              {shown.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {shown.map((t) => {
                    const idx = all.indexOf(t);
                    return (
                      <ReviewCard
                        key={t.id}
                        t={t}
                        isBusiness={p.key === "testimonials-business"}
                        canMoveUp={idx > 0}
                        canMoveDown={idx < all.length - 1}
                        onEdit={() => setPanel({ open: true, editing: t, prefill: null })}
                        onDuplicate={() => setPanel({ open: true, editing: null, prefill: t })}
                        onToggle={() =>
                          run(
                            () => toggleTestimonialHidden(t.id),
                            t.hidden ? "Review is visible on the website." : "Review hidden from the website.",
                            "info"
                          )
                        }
                        onMove={(dir) => run(() => moveTestimonial(t.id, dir))}
                        onDelete={() => handleDelete(t)}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center text-sm text-gray-400 bg-white rounded-2xl border border-dashed border-gray-200">
                  {all.length
                    ? "No reviews match this filter."
                    : "No reviews here — this section is hidden on the website until you add one."}
                </div>
              )}
            </section>
          );
        })
      )}

      <TestimonialPanel
        open={panel.open}
        testimonial={panel.editing}
        prefill={panel.prefill}
        defaultPlacements={panel.prefill ? [] : [tab]}
        placements={placements}
        onClose={() => setPanel({ open: false, editing: null, prefill: null })}
        onSubmit={handleSubmit}
      />
    </>
  );
}

export default function ReviewsPage() {
  return (
    <DashboardShell searchPlaceholder="Search reviews by name or text...">
      <ReviewsContent />
    </DashboardShell>
  );
}

function ReviewCard({ t, isBusiness, canMoveUp, canMoveDown, onEdit, onDuplicate, onToggle, onMove, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const item = (Icon, text, fn, cls = "text-gray-700 hover:bg-gray-50") => (
    <button onClick={() => { setMenuOpen(false); fn(); }} className={`w-full flex items-center gap-2 px-3 py-2 ${cls}`}>
      <Icon size={15} /> {text}
    </button>
  );

  return (
    <article
      className={`relative bg-white rounded-2xl border p-5 flex flex-col transition-all ${
        t.hidden ? "border-gray-200 opacity-60" : "border-gray-100 hover:shadow-md hover:border-brand-200"
      }`}
    >
      <div ref={menuRef} className="absolute top-3 right-3">
        <button onClick={() => setMenuOpen((o) => !o)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100" title="Actions">
          <MoreVertical size={16} />
        </button>
        {menuOpen && (
          <div className="absolute right-0 mt-1 w-52 bg-white rounded-xl border border-gray-100 shadow-lg py-1 text-sm z-10">
            {item(Pencil, "Edit", onEdit)}
            {item(Copy, "Copy to another page", onDuplicate)}
            {item(t.hidden ? Eye : EyeOff, t.hidden ? "Show on website" : "Hide from website", onToggle)}
            {canMoveUp && item(ArrowUp, "Move up", () => onMove("up"))}
            {canMoveDown && item(ArrowDown, "Move down", () => onMove("down"))}
            {item(Trash2, "Delete", onDelete, "text-red-600 hover:bg-red-50")}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 mb-3 pr-8 flex-wrap">
        {t.hidden ? (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-200 text-gray-600 flex items-center gap-1">
            <EyeOff size={10} /> Hidden
          </span>
        ) : (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-brand-100 text-brand-700 flex items-center gap-1">
            <Eye size={10} /> Live
          </span>
        )}
        {t.featured && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-1">
            <Sparkles size={10} /> Highlighted
          </span>
        )}
        {t.rating > 0 && (
          <span className="flex items-center gap-0.5 ml-1" aria-label={`${t.rating} out of 5 stars`}>
            {Array.from({ length: t.rating }).map((_, i) => (
              <Star key={i} size={12} className="fill-amber-400 text-amber-400" />
            ))}
          </span>
        )}
      </div>

      <p className="text-sm text-gray-600 leading-relaxed line-clamp-5 flex-1 whitespace-pre-line break-words">
        “{t.message}”
      </p>

      <div className="flex items-center gap-3 mt-4 pt-3 border-t border-gray-50">
        {t.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoSrc(t.photo)} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
        ) : (
          <span className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500 to-steel-500 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {isBusiness ? <Building2 size={18} /> : initials(t.name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{t.name}</p>
          {t.role && <p className="text-xs text-gray-400 truncate">{t.role}</p>}
        </div>
      </div>
    </article>
  );
}

function CardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
      <div className="h-4 w-16 rounded-full bg-gray-100 mb-4" />
      <div className="h-3 w-full rounded bg-gray-100 mb-2" />
      <div className="h-3 w-full rounded bg-gray-100 mb-2" />
      <div className="h-3 w-2/3 rounded bg-gray-100 mb-5" />
      <div className="flex items-center gap-3 pt-3 border-t border-gray-50">
        <div className="w-10 h-10 rounded-full bg-gray-100" />
        <div className="h-3 w-24 rounded bg-gray-100" />
      </div>
    </div>
  );
}
