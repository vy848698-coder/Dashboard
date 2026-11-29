// Solar Saathi "Apply now" applications and their documents, uploaded by
// customers in the chatbot and stored on the website's server
// (saathi_applications / saathi_documents tables + a private folder).
//
// Endpoints live next to NEXT_PUBLIC_SAATHI_API:
//   get_saathi_applications.php  → list of applications + document metadata
//   saathi_document_file.php     → one file (owner login; every view is logged)
//   update_saathi_document.php   → document status / application status
// All of them need the owner's login token (withKey adds it); the shared
// admin key alone is refused for these.

import { withKey } from "./apiConfig";

const BASE = (process.env.NEXT_PUBLIC_SAATHI_API || "").replace(/[^/]*$/, "");
const url = (file) => `${BASE}${file}`;

async function json(res) {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
  return body;
}

export async function getApplications() {
  if (!BASE) throw new Error("Solar Saathi API not configured.");
  const res = await fetch(url("get_saathi_applications.php"), { cache: "no-store", headers: withKey() });
  const body = await json(res);
  return {
    applications: Array.isArray(body.applications) ? body.applications : [],
    statuses: body.statuses || [],
    labels: body.labels || {},
  };
}

// The file as a blob: URL the page can show in an <img> / <iframe>. The caller
// revokes it (URL.revokeObjectURL) when done.
export async function fetchDocumentUrl(id, { download = false } = {}) {
  const res = await fetch(`${url("saathi_document_file.php")}?id=${id}${download ? "&download=1" : ""}`, {
    cache: "no-store",
    headers: withKey(),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

async function post(body) {
  const res = await fetch(url("update_saathi_document.php"), {
    method: "POST",
    headers: withKey({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });
  return json(res);
}

export const setDocumentStatus = (id, status, note = "") => post({ id, status, note });
export const setApplicationStatus = (journey, status) => post({ journey, appStatus: status });

export const fileExt = (mime) => (mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : "jpg");
export const isImage = (mime) => mime === "image/jpeg" || mime === "image/png";
export const sizeLabel = (n) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
