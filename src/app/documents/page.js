"use client";

// Customer documents from Solar Saathi's "Apply now": every application, its
// customer and the files they uploaded (PDF / JPEG / PNG). Files are fetched
// with the owner's login token and shown from memory, never by a public URL;
// the website logs every view/download.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FolderOpen, FileText, Image as ImageIcon, Eye, Download, CheckCircle2, RotateCcw, X, ChevronLeft,
  ChevronRight, Phone, MessageCircle, Mail, MapPin, AlertTriangle, Loader2, RefreshCw, ExternalLink,
} from "lucide-react";
import DashboardShell, { useGlobalSearch } from "@/components/DashboardShell";
import { useToast } from "@/components/Toast";
import { appStatusStyles } from "@/components/SaathiDocuments";
import {
  getApplications, fetchDocumentUrl, setDocumentStatus, setApplicationStatus, fileExt, isImage, sizeLabel,
} from "@/data/saathiApplications";

const DOC_ORDER = ["bill", "aadhaar", "pan", "bank", "ror", "roof"];
const docStatusStyles = {
  Received: "bg-gray-100 text-gray-600",
  Verified: "bg-brand-100 text-brand-700",
  "Re-upload": "bg-red-100 text-red-700",
};
const STATUS_LABEL = { Draft: "In progress", Applied: "Applied on portal" };
const REFRESH_MS = 20_000;

const when = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
const digits = (m) => (m || "").replace(/\D/g, "").slice(-10);

function DocumentsContent() {
  const toast = useToast();
  const { query } = useGlobalSearch();
  const [data, setData] = useState(null); // { applications, statuses, labels }
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(null); // status or "All"; null until first load
  const [openId, setOpenId] = useState(null); // journeyId in the drawer
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getApplications();
      setData(d);
      setError(null);
      setFilter((f) => f ?? (d.applications.some((a) => a.status === "Submitted") ? "Submitted" : "All"));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const apps = data?.applications || [];
  const counts = useMemo(() => {
    const c = { All: apps.length };
    for (const a of apps) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [apps]);

  const q = query.trim().toLowerCase();
  const shown = apps.filter(
    (a) =>
      (filter === "All" || a.status === filter) &&
      (!q ||
        [a.customer.name, a.customer.mobile, a.consumerNo, a.customer.bookingId, a.nameOnBill, a.customer.place]
          .some((v) => (v || "").toLowerCase().includes(q)))
  );
  const open = apps.find((a) => a.journeyId === openId) || null;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-6 pb-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customer Documents</h1>
          <p className="text-sm text-gray-500 mt-1">
            Documents customers upload in Solar Saathi&apos;s &ldquo;Apply now&rdquo;: view, download and verify them.
          </p>
        </div>
        <button
          onClick={refresh}
          className="self-start sm:self-auto flex items-center gap-2 px-3.5 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-600 hover:bg-gray-50 whitespace-nowrap"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Status filter */}
      {data && (
        <div className="flex gap-1.5 flex-wrap mt-4 mb-4">
          {["Submitted", "All", ...data.statuses.filter((s) => s !== "Submitted")].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === s ? "bg-brand-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {s === "Submitted" ? "Needs review" : STATUS_LABEL[s] || s}
              <span className={`ml-1.5 text-xs ${filter === s ? "text-brand-100" : "text-gray-400"}`}>{counts[s] || 0}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 mt-4">
          Couldn&apos;t load the applications: {error}
        </div>
      )}

      {!data && !error && (
        <div className="space-y-3 mt-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-gray-100 animate-pulse" />
          ))}
        </div>
      )}

      {data && (
        <div className="space-y-3">
          {shown.map((a) => (
            <ApplicationRow key={a.journeyId} a={a} labels={data.labels} onOpen={() => setOpenId(a.journeyId)} />
          ))}
          {shown.length === 0 && (
            <div className="py-16 text-center text-sm text-gray-400 bg-white rounded-2xl border border-dashed border-gray-200">
              <FolderOpen size={28} className="mx-auto mb-2 text-gray-300" />
              {apps.length === 0
                ? "No applications yet. When a customer uploads documents in Solar Saathi, they appear here."
                : q
                ? "No applications match your search."
                : "No applications with this status."}
            </div>
          )}
        </div>
      )}

      <ApplicationDrawer
        app={open}
        labels={data?.labels || {}}
        statuses={data?.statuses || []}
        onClose={() => setOpenId(null)}
        onChanged={load}
        toast={toast}
      />
    </>
  );
}

export default function DocumentsPage() {
  return (
    <DashboardShell searchPlaceholder="Search by name, mobile, consumer no. or booking ID...">
      <DocumentsContent />
    </DashboardShell>
  );
}

/* ---------------------------------------------------------------- list row */

function ApplicationRow({ a, labels, onOpen }) {
  const missing = Object.keys(a.missing || {});
  const pdfs = a.documents.filter((d) => d.mime === "application/pdf").length;
  const images = a.documents.length - pdfs;
  return (
    <button
      onClick={onOpen}
      className="w-full text-left bg-white rounded-2xl border border-gray-100 hover:border-brand-200 hover:shadow-md transition-all p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-6"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-semibold text-gray-900 truncate">{a.customer.name || "Unnamed customer"}</p>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${appStatusStyles[a.status] || "bg-gray-100 text-gray-600"}`}>
            {STATUS_LABEL[a.status] || a.status}
          </span>
        </div>
        <p className="text-sm text-gray-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
          {a.customer.mobile && <span>+91 {a.customer.mobile}</span>}
          {a.customer.place && <span>{a.customer.place}</span>}
          {a.consumerNo && <span>Consumer no. {a.consumerNo}</span>}
        </p>
      </div>

      <div className="flex items-center gap-4 text-sm shrink-0">
        <div className="text-gray-600">
          <p className="flex items-center gap-1.5">
            <FileText size={14} className="text-gray-400" />
            {a.counts.total} file{a.counts.total === 1 ? "" : "s"}
            <span className="text-gray-400">
              ({pdfs} PDF, {images} image{images === 1 ? "" : "s"})
            </span>
          </p>
          <p className="text-xs mt-0.5">
            {a.counts.verified > 0 && <span className="text-brand-700">{a.counts.verified} verified </span>}
            {a.counts.reupload > 0 && <span className="text-red-600">{a.counts.reupload} to re-upload </span>}
            {missing.length > 0 ? (
              <span className="text-amber-700">
                Missing: {missing.map((t) => (labels[t] || t).replace(/\s*\(.*\)$/, "")).join(", ")}
              </span>
            ) : (
              a.counts.total > 0 && <span className="text-gray-400">All required documents in</span>
            )}
          </p>
        </div>
        <div className="text-right text-xs text-gray-400 w-40 whitespace-nowrap hidden sm:block">
          {a.submittedAt ? (
            <>
              Submitted
              <br />
              <span className="text-gray-600">{when(a.submittedAt)}</span>
            </>
          ) : (
            <>
              Still uploading
              <br />
              <span className="text-gray-600">{when(a.updatedAt)}</span>
            </>
          )}
        </div>
        <span className="hidden md:inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-brand-50 text-brand-700 text-xs font-medium">
          <Eye size={14} /> Open
        </span>
      </div>
    </button>
  );
}

/* ------------------------------------------------------------- detail drawer */

function ApplicationDrawer({ app, labels, statuses, onClose, onChanged, toast }) {
  const isOpen = Boolean(app);
  const [thumbs, setThumbs] = useState({}); // doc id → blob URL (images only)
  const [viewer, setViewer] = useState(null); // index into docs
  const urlsRef = useRef({});
  const journey = app?.journeyId;

  const docs = useMemo(
    () => (app ? DOC_ORDER.flatMap((t) => app.documents.filter((d) => d.type === t)) : []),
    [app]
  );

  // Free every blob when the application changes or the drawer closes.
  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = {};
      setThumbs({});
      setViewer(null);
    };
  }, [journey]);

  // Image previews, loaded when the owner opens the application.
  useEffect(() => {
    if (!app) return;
    let cancelled = false;
    app.documents.filter((d) => isImage(d.mime) && !urlsRef.current[d.id]).forEach(async (d) => {
      try {
        const u = await fetchDocumentUrl(d.id);
        if (cancelled) return URL.revokeObjectURL(u);
        urlsRef.current[d.id] = u;
        setThumbs((t) => ({ ...t, [d.id]: u }));
      } catch {
        setThumbs((t) => ({ ...t, [d.id]: "error" }));
      }
    });
    return () => { cancelled = true; };
  }, [app]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && viewer === null && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, viewer, onClose]);

  async function getUrl(d) {
    if (urlsRef.current[d.id]) return urlsRef.current[d.id];
    const u = await fetchDocumentUrl(d.id);
    urlsRef.current[d.id] = u;
    return u;
  }

  async function download(d) {
    try {
      const u = await fetchDocumentUrl(d.id, { download: true });
      const a = document.createElement("a");
      a.href = u;
      a.download = `${(labels[d.type] || d.type).replace(/\s*\(.*\)$/, "")} - ${app.customer.name || app.journeyId}.${fileExt(d.mime)}`.replace(/[\\/:*?"<>|]+/g, "_");
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 60_000);
    } catch (e) {
      toast(`Couldn't download: ${e.message}`, "error");
    }
  }

  async function docStatus(d, status) {
    let note = "";
    if (status === "Re-upload") {
      note = window.prompt('What should the customer fix? (e.g. "Bill is blurry")', d.note || "");
      if (note === null) return;
    }
    try {
      await setDocumentStatus(d.id, status, note);
      toast(status === "Verified" ? "Document verified." : "Marked for re-upload. Please call the customer.", "success");
      onChanged();
    } catch (e) {
      toast(`Couldn't save: ${e.message}`, "error");
    }
  }

  async function appStatus(status) {
    if (["Applied", "Installed", "Closed"].includes(status) && app.documents.some((d) => d.type === "aadhaar") &&
        !window.confirm(`Set status to "${STATUS_LABEL[status] || status}"?\n\nThe customer's Aadhaar copy will be deleted now, as promised in their consent.`)) return;
    try {
      const out = await setApplicationStatus(app.journeyId, status);
      toast(out.aadhaarDeleted ? `Status: ${STATUS_LABEL[status] || status}. Aadhaar copy deleted.` : `Status: ${STATUS_LABEL[status] || status}.`, "success");
      onChanged();
    } catch (e) {
      toast(`Couldn't save: ${e.message}`, "error");
    }
  }

  const missing = app ? Object.entries(app.missing || {}) : [];
  const mobile = digits(app?.customer.mobile);

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-gray-900/40 z-40 transition-opacity ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      />
      <aside
        className={`fixed top-0 right-0 h-full w-full max-w-3xl bg-gray-50 z-50 shadow-2xl flex flex-col transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {app && (
          <>
            <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 bg-white border-b border-gray-100">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-semibold text-gray-900 truncate">{app.customer.name || "Unnamed customer"}</h2>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${appStatusStyles[app.status] || "bg-gray-100 text-gray-600"}`}>
                    {STATUS_LABEL[app.status] || app.status}
                  </span>
                </div>
                <p className="text-sm text-gray-500">
                  {app.submittedAt ? `Submitted ${when(app.submittedAt)}` : `Still uploading · last change ${when(app.updatedAt)}`}
                </p>
              </div>
              <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 shrink-0" title="Close">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Customer + connection */}
              <section className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5">
                <div className="grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-3 text-sm [&>div:first-child]:col-span-2 sm:[&>div:first-child]:col-span-1 [&>div:nth-child(2)]:col-span-2 sm:[&>div:nth-child(2)]:col-span-1">
                  <Info label="Mobile">
                    {mobile ? (
                      <span className="flex flex-wrap items-center gap-2">
                        +91 {app.customer.mobile}
                        <a href={`tel:+91${mobile}`} className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"><Phone size={12} /> Call</a>
                        <a href={`https://wa.me/91${mobile}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"><MessageCircle size={12} /> WhatsApp</a>
                      </span>
                    ) : null}
                  </Info>
                  <Info label="Email">
                    {app.customer.email ? (
                      <a href={`mailto:${app.customer.email}`} className="inline-flex items-center gap-1 text-brand-700 hover:underline break-all"><Mail size={12} /> {app.customer.email}</a>
                    ) : null}
                  </Info>
                  <Info label="Location">{app.customer.place ? <span className="inline-flex items-center gap-1"><MapPin size={12} className="text-gray-400" /> {app.customer.place}</span> : null}</Info>
                  <Info label="Booking ID">{app.customer.bookingId || null}</Info>
                  <Info label="DISCOM">{app.discom || null}</Info>
                  <Info label="Consumer number">{app.consumerNo || null}</Info>
                  <Info label="Name on bill">{app.nameOnBill || null}</Info>
                  <Info label="System size">{app.customer.systemKw ? `${app.customer.systemKw} kW` : null}</Info>
                </div>
              </section>

              {missing.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    Still missing:{" "}
                    {missing.map(([t, n]) => `${(labels[t] || t).replace(/\s*\(.*\)$/, "")}${n > 1 ? ` (${n} more)` : ""}`).join(", ")}
                  </span>
                </div>
              )}

              {/* Documents */}
              <section>
                <h3 className="text-sm font-semibold text-gray-900 mb-3">
                  Documents <span className="text-gray-400 font-normal">· {docs.length}</span>
                </h3>
                {docs.length === 0 ? (
                  <p className="text-sm text-gray-400 bg-white rounded-2xl border border-dashed border-gray-200 py-8 text-center">
                    No documents uploaded yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {docs.map((d, i) => {
                      const same = docs.filter((x) => x.type === d.type);
                      const title = `${labels[d.type] || d.type}${same.length > 1 ? ` (${same.indexOf(d) + 1})` : ""}`;
                      return (
                        <DocCard
                          key={d.id}
                          d={d}
                          title={title}
                          thumb={thumbs[d.id]}
                          onView={() => setViewer(i)}
                          onDownload={() => download(d)}
                          onVerify={() => docStatus(d, "Verified")}
                          onAskAgain={() => docStatus(d, "Re-upload")}
                        />
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Application status */}
              <section className="bg-white rounded-2xl border border-gray-100 p-4 sm:p-5">
                <p className="text-sm font-semibold text-gray-900 mb-2">Application status</p>
                <div className="flex flex-wrap gap-1.5">
                  {statuses.map((s) => (
                    <button
                      key={s}
                      onClick={() => s !== app.status && appStatus(s)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        app.status === s ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {STATUS_LABEL[s] || s}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-400 mt-2">
                  &ldquo;Applied on portal&rdquo; (and later statuses) deletes the Aadhaar copy, as promised in the customer&apos;s consent.
                  Every view and download is logged.
                </p>
              </section>
            </div>
          </>
        )}
      </aside>

      {app && viewer !== null && docs[viewer] && (
        <Viewer
          docs={docs}
          index={viewer}
          labels={labels}
          getUrl={getUrl}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
          onDownload={download}
        />
      )}
    </>
  );
}

function Info({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-400">{label}</p>
      <div className={`mt-0.5 ${children ? "text-gray-800" : "text-gray-300"}`}>{children || "—"}</div>
    </div>
  );
}

function DocCard({ d, title, thumb, onView, onDownload, onVerify, onAskAgain }) {
  const pdf = d.mime === "application/pdf";
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden flex flex-col">
      <button onClick={onView} className="relative aspect-[16/10] sm:aspect-[4/3] bg-gray-100 flex items-center justify-center group overflow-hidden" title="View">
        {pdf ? (
          <span className="flex flex-col items-center text-red-500">
            <FileText size={44} strokeWidth={1.5} />
            <span className="mt-1 text-xs font-semibold tracking-wide">PDF</span>
          </span>
        ) : thumb && thumb !== "error" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt={title} className="w-full h-full object-contain p-2" />
        ) : thumb === "error" ? (
          <span className="text-xs text-red-500 px-4 text-center">Preview unavailable</span>
        ) : (
          <Loader2 size={22} className="animate-spin text-gray-300" />
        )}
        <span className="absolute inset-0 bg-gray-900/0 group-hover:bg-gray-900/30 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-xs font-medium text-gray-800">
            <Eye size={14} /> View
          </span>
        </span>
      </button>
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900">{title}</p>
            <p className="text-xs text-gray-400 truncate flex items-center gap-1">
              {pdf ? <FileText size={11} /> : <ImageIcon size={11} />}
              {d.name || `${d.type}.${fileExt(d.mime)}`} · {sizeLabel(d.size)}
            </p>
          </div>
          <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full ${docStatusStyles[d.status] || "bg-gray-100 text-gray-600"}`}>{d.status}</span>
        </div>
        {d.note && <p className="text-xs text-red-600">↻ {d.note}</p>}
        <div className="flex flex-wrap gap-1.5 mt-auto">
          <SmallBtn onClick={onView} icon={Eye}>View</SmallBtn>
          <SmallBtn onClick={onDownload} icon={Download}>Download</SmallBtn>
          {d.status !== "Verified" && <SmallBtn onClick={onVerify} icon={CheckCircle2}>Verify</SmallBtn>}
          {d.status !== "Re-upload" && <SmallBtn onClick={onAskAgain} icon={RotateCcw}>Ask again</SmallBtn>}
        </div>
      </div>
    </div>
  );
}

function SmallBtn({ onClick, icon: Icon, children }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
    >
      <Icon size={13} /> {children}
    </button>
  );
}

/* -------------------------------------------------------- full-screen viewer */

function Viewer({ docs, index, labels, getUrl, onIndex, onClose, onDownload }) {
  const d = docs[index];
  const [src, setSrc] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setErr(null);
    getUrl(d).then((u) => !cancelled && setSrc(u)).catch((e) => !cancelled && setErr(e.message));
    return () => { cancelled = true; };
  }, [d, getUrl]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
      else if (e.key === "ArrowRight" && index < docs.length - 1) onIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, docs.length, onIndex, onClose]);

  const pdf = d.mime === "application/pdf";
  return (
    <div className="fixed inset-0 z-[60] bg-gray-950/90 flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{labels[d.type] || d.type}</p>
          <p className="text-xs text-gray-400 truncate">
            {d.name} · {sizeLabel(d.size)} · {index + 1} of {docs.length}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {src && (
            <a href={src} target="_blank" rel="noreferrer" className="p-2 rounded-lg hover:bg-white/10" title="Open in new tab">
              <ExternalLink size={18} />
            </a>
          )}
          <button onClick={() => onDownload(d)} className="p-2 rounded-lg hover:bg-white/10" title="Download">
            <Download size={18} />
          </button>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10" title="Close (Esc)">
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-14 pb-4">
        {err ? (
          <p className="text-sm text-red-300">Couldn&apos;t open this document: {err}</p>
        ) : !src ? (
          <Loader2 size={28} className="animate-spin text-gray-400" />
        ) : pdf ? (
          <iframe src={src} title={d.name} className="w-full h-full max-w-5xl rounded-lg bg-white" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={d.name} className="max-w-full max-h-full object-contain rounded-lg" />
        )}

        {index > 0 && (
          <button
            onClick={() => onIndex(index - 1)}
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            title="Previous"
          >
            <ChevronLeft size={22} />
          </button>
        )}
        {index < docs.length - 1 && (
          <button
            onClick={() => onIndex(index + 1)}
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            title="Next"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>
    </div>
  );
}
