"use client";

// The "Apply now" application of one Solar Saathi lead: connection details,
// consent record, the documents (view / download / verify / ask again) and the
// application status. Files are fetched with the owner's login token and opened
// from memory; they are never linked by a public URL.

import { useCallback, useEffect, useState } from "react";
import { FileText, Download, Eye, CheckCircle2, RotateCcw, ShieldCheck, ChevronDown } from "lucide-react";
import { withKey } from "@/data/apiConfig";
import { useToast } from "./Toast";

const API_BASE = (process.env.NEXT_PUBLIC_SAATHI_API || "").replace(/[^/]*$/, "");
const url = (file) => `${API_BASE}${file}`;

const DOC_ORDER = ["bill", "aadhaar", "pan", "bank", "ror", "roof"];

export const appStatusStyles = {
  Draft: "bg-gray-100 text-gray-600",
  Submitted: "bg-amber-100 text-amber-700",
  Verified: "bg-sky-100 text-sky-700",
  Applied: "bg-brand-100 text-brand-700",
  Installed: "bg-brand-600 text-white",
  Closed: "bg-steel-100 text-steel-600",
};

const docStatusStyles = {
  Received: "bg-gray-100 text-gray-600",
  Verified: "bg-brand-100 text-brand-700",
  "Re-upload": "bg-red-100 text-red-700",
};

const kb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function SaathiDocuments({ journeyId, onChanged }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [showConsent, setShowConsent] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${url("get_saathi_documents.php")}?journey=${encodeURIComponent(journeyId)}`, {
        cache: "no-store",
        headers: withKey(),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setData(body);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [journeyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function post(body) {
    const res = await fetch(url("update_saathi_document.php"), {
      method: "POST",
      headers: withKey({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
    });
    const out = await res.json().catch(() => null);
    if (!res.ok) throw new Error(out?.error || `HTTP ${res.status}`);
    return out;
  }

  async function openDoc(doc, download) {
    // Opened before the fetch so the browser doesn't treat it as a pop-up.
    const win = download ? null : window.open("", "_blank");
    try {
      const res = await fetch(`${url("saathi_document_file.php")}?id=${doc.id}${download ? "&download=1" : ""}`, { headers: withKey() });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
      const blobUrl = URL.createObjectURL(await res.blob());
      if (win) win.location.href = blobUrl;
      else {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `${doc.type}_${doc.id}${doc.mime === "application/pdf" ? ".pdf" : doc.mime === "image/png" ? ".png" : ".jpg"}`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e) {
      win?.close();
      toast(`Couldn't open the document: ${e.message}`, "error");
    }
  }

  async function setDocStatus(doc, status) {
    let note = "";
    if (status === "Re-upload") {
      note = window.prompt("What should the customer fix? (e.g. \"Bill is blurry\")", doc.note || "") ?? null;
      if (note === null) return;
    }
    try {
      await post({ id: doc.id, status, note });
      toast(status === "Verified" ? "Document verified." : "Marked for re-upload. Please call the customer.", "success");
      load();
    } catch (e) {
      toast(`Couldn't save: ${e.message}`, "error");
    }
  }

  async function setAppStatus(status) {
    if (status === "Applied" && !window.confirm("Mark as filed on the PM Surya Ghar portal?\n\nThe customer's Aadhaar copy will be deleted now, as promised in their consent.")) return;
    try {
      const out = await post({ journey: journeyId, appStatus: status });
      toast(out.aadhaarDeleted ? `Status: ${status}. Aadhaar copy deleted.` : `Status: ${status}.`, "success");
      load();
      onChanged?.();
    } catch (e) {
      toast(`Couldn't save: ${e.message}`, "error");
    }
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Couldn&apos;t load the application: {error}
      </div>
    );
  }
  if (!data) return <p className="text-sm text-gray-400">Loading application…</p>;
  if (!data.application) return null; // this lead never started "Apply now"

  const a = data.application;
  const labels = data.labels || {};
  const missing = Object.keys(data.missing || {});

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide flex items-center gap-1.5">
          <FileText size={14} /> Application &amp; documents
        </p>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${appStatusStyles[a.status] || "bg-gray-100 text-gray-600"}`}>{a.status}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Field label="DISCOM" value={a.discom} />
        <Field label="Consumer number" value={a.consumerNo} />
        <Field label="Name on bill" value={a.nameOnBill} />
        <Field label="Submitted" value={a.submittedAt ? new Date(a.submittedAt.replace(" ", "T")).toLocaleString("en-IN") : "Not yet"} />
      </div>

      {missing.length > 0 && (
        <p className="text-xs text-red-700">Missing: {missing.map((t) => labels[t] || t).join(", ")}</p>
      )}

      <ul className="space-y-2">
        {DOC_ORDER.flatMap((type) =>
          data.documents
            .filter((d) => d.type === type)
            .map((d, i, all) => (
              <li key={d.id} className="rounded-lg border border-gray-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      {labels[type] || type}
                      {all.length > 1 ? ` (${i + 1})` : ""}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      {d.name} · {kb(d.size)}
                    </p>
                    {d.note && <p className="text-xs text-red-600 mt-0.5">↻ {d.note}</p>}
                  </div>
                  <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full ${docStatusStyles[d.status] || "bg-gray-100 text-gray-600"}`}>{d.status}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <SmallBtn onClick={() => openDoc(d, false)} icon={Eye}>View</SmallBtn>
                  <SmallBtn onClick={() => openDoc(d, true)} icon={Download}>Download</SmallBtn>
                  {d.status !== "Verified" && <SmallBtn onClick={() => setDocStatus(d, "Verified")} icon={CheckCircle2}>Verify</SmallBtn>}
                  {d.status !== "Re-upload" && <SmallBtn onClick={() => setDocStatus(d, "Re-upload")} icon={RotateCcw}>Ask again</SmallBtn>}
                </div>
              </li>
            ))
        )}
        {data.documents.length === 0 && <li className="text-sm text-gray-400">No documents uploaded yet.</li>}
      </ul>

      <div>
        <p className="text-xs text-gray-500 mb-1.5">Application status</p>
        <div className="flex flex-wrap gap-1.5">
          {(data.statuses || []).map((s) => (
            <button
              key={s}
              onClick={() => s !== a.status && setAppStatus(s)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                a.status === s ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {s === "Applied" ? "Applied on portal" : s}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-gray-400 mt-1.5">
          &ldquo;Applied on portal&rdquo; deletes the Aadhaar copy. Documents of customers who don&apos;t go ahead are deleted
          automatically {data.retentionMonths} months after the last activity.
        </p>
      </div>

      <div>
        <button onClick={() => setShowConsent((v) => !v)} className="text-xs text-gray-500 hover:text-gray-700 inline-flex items-center gap-1">
          <ShieldCheck size={13} /> Consent: {a.consentVersion}, {a.consentAt ? new Date(a.consentAt.replace(" ", "T")).toLocaleString("en-IN") : "—"}
          {a.consentIp ? `, IP ${a.consentIp}` : ""}
          <ChevronDown size={13} className={showConsent ? "rotate-180" : ""} />
        </button>
        {showConsent && (
          <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-white border border-gray-200 p-3 text-[11px] text-gray-600 font-sans">
            {a.consentText}
          </pre>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`mt-0.5 ${value ? "text-gray-800" : "text-gray-300"}`}>{value || "—"}</p>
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
