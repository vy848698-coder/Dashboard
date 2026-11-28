"use client";

import { useEffect, useRef, useState } from "react";
import { X, ImagePlus, Loader2, Star, Trash2, Check } from "lucide-react";
import { photoSrc } from "@/data/testimonials";

const empty = { name: "", role: "", message: "", rating: 5, featured: false };

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_SIZE = 400; // shown as a small circle on the site

// Downscale + re-encode the chosen photo to a small JPEG data URL.
function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, PHOTO_SIZE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

/**
 * Add / edit a review.
 *  - testimonial: the review being edited (edit mode), or null to create
 *  - prefill:     values to start a new review from (e.g. "Duplicate to another page")
 *  - defaultPlacements: placement keys ticked when creating
 *  - placements:  [{ key, page, section, style }]
 */
export default function TestimonialPanel({
  open, testimonial, prefill, defaultPlacements = [], placements = [], onClose, onSubmit,
}) {
  const isEdit = Boolean(testimonial);
  const [form, setForm] = useState(empty);
  const [chosen, setChosen] = useState([]); // placement keys
  const [photo, setPhoto] = useState("");
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const src = testimonial || prefill;
    setForm(
      src
        ? {
            name: src.name || "",
            role: src.role || "",
            message: src.message || "",
            rating: Number.isFinite(src.rating) ? src.rating : 5,
            featured: Boolean(src.featured),
          }
        : empty
    );
    setPhoto(src?.photo || "");
    setChosen(testimonial ? [testimonial.placement] : defaultPlacements);
    setRemovePhoto(false);
    setErrors({});
    setSaving(false);
    // defaultPlacements is a fresh array each render; only reset on open/target change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, testimonial, prefill]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const byKey = Object.fromEntries(placements.map((p) => [p.key, p]));
  const chosenPlacements = chosen.map((k) => byKey[k]).filter(Boolean);
  const anyTestiStyle = chosenPlacements.some((p) => p.style === "testi");
  const onlyBusiness = chosen.length > 0 && chosen.every((k) => k === "testimonials-business");

  function togglePlacement(key) {
    setChosen((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));
    setErrors((x) => ({ ...x, placements: undefined }));
  }

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrors((x) => ({ ...x, photo: "Use a JPG, PNG, or WEBP image." }));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrors((x) => ({ ...x, photo: "Image is over 5 MB. Choose a smaller file." }));
      return;
    }
    try {
      setPhoto(await compressPhoto(file));
      setRemovePhoto(false);
      setErrors((x) => ({ ...x, photo: undefined }));
    } catch {
      setErrors((x) => ({ ...x, photo: "Couldn't process that image." }));
    }
  }

  function validate() {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (!form.message.trim()) errs.message = "Review text is required";
    if (form.message.length > 3000) errs.message = "Keep it under 3000 characters";
    if (!chosen.length) errs.placements = "Choose at least one page";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submit() {
    if (!validate()) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      role: form.role.trim(),
      message: form.message.trim(),
      rating: Number(form.rating),
      featured: anyTestiStyle && form.featured,
      photo,
      removePhoto,
      ...(isEdit ? { placement: chosen[0] } : { placements: chosen }),
    };
    const ok = await onSubmit?.(payload);
    setSaving(false);
    if (ok !== false) onClose();
  }

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-gray-900/40 z-40 transition-opacity ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      <aside
        className={`fixed top-0 right-0 h-full w-full max-w-xl bg-white z-50 shadow-2xl flex flex-col transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{isEdit ? "Edit Review" : "Add Review"}</h2>
            <p className="text-sm text-gray-500">
              {isEdit
                ? "Changes go live on the website when you save."
                : "It appears on every page you tick, in that page's card design."}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Where it shows */}
          <Field
            label={isEdit ? "Shown on" : "Show on"}
            hint={isEdit ? "pick another page to move it" : "tick one or more"}
            error={errors.placements}
            required
          >
            {isEdit ? (
              <select value={chosen[0] || ""} onChange={(e) => setChosen([e.target.value])} className={inputCls()}>
                {placements.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.page} — {p.section}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {placements.map((p) => {
                  const on = chosen.includes(p.key);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => togglePlacement(p.key)}
                      className={`flex items-start gap-2.5 text-left px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                        on ? "border-brand-500 bg-brand-50" : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          on ? "bg-brand-600 border-brand-600 text-white" : "border-gray-300 bg-white"
                        }`}
                      >
                        {on && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="min-w-0">
                        <span className={`block font-medium ${on ? "text-brand-800" : "text-gray-700"}`}>{p.page}</span>
                        <span className="block text-xs text-gray-400">{p.section}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Field>

          {/* Photo */}
          <Field label="Photo" hint="optional" error={errors.photo}>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="hidden" />
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-20 h-20 rounded-full border-2 border-dashed border-gray-200 hover:border-brand-300 hover:bg-brand-50/30 flex items-center justify-center text-gray-400 overflow-hidden shrink-0"
              >
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoSrc(photo)} alt="" className="w-full h-full object-cover" />
                ) : (
                  <ImagePlus size={24} />
                )}
              </button>
              <div className="text-xs text-gray-400 space-y-1.5">
                <p>JPG, PNG, or WEBP · up to 5 MB.</p>
                <p>Without a photo, the website shows {onlyBusiness ? "a building icon" : "the person's initials"}.</p>
                {photo && (
                  <button
                    type="button"
                    onClick={() => { setPhoto(""); setRemovePhoto(true); }}
                    className="flex items-center gap-1 text-red-500 hover:text-red-600"
                  >
                    <Trash2 size={12} /> Remove photo
                  </button>
                )}
              </div>
            </div>
          </Field>

          <Field label="Name" error={errors.name} required>
            <input
              value={form.name}
              onChange={set("name")}
              maxLength={120}
              placeholder="Rajesh Sahoo"
              className={inputCls(errors.name)}
            />
          </Field>

          <Field label="Role / details" hint="shown under the name">
            <input
              value={form.role}
              onChange={set("role")}
              maxLength={160}
              placeholder="Homeowner · 3 kW Rooftop, Bhubaneswar"
              className={inputCls()}
            />
          </Field>

          <Field label="Star rating">
            <div className="flex items-center gap-1 flex-wrap">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, rating: n }))}
                  className="p-1"
                  title={`${n} star${n > 1 ? "s" : ""}`}
                >
                  <Star size={22} className={n <= form.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, rating: 0 }))}
                className={`ml-2 px-2.5 py-1 rounded-md text-xs border ${
                  Number(form.rating) === 0
                    ? "border-brand-500 bg-brand-50 text-brand-700"
                    : "border-gray-200 text-gray-500 hover:bg-gray-50"
                }`}
              >
                Don&apos;t show stars
              </button>
            </div>
          </Field>

          <Field label="Review" error={errors.message} required>
            <textarea
              value={form.message}
              onChange={set("message")}
              rows={7}
              maxLength={3000}
              placeholder="What the customer said about Clans Machina..."
              className={inputCls(errors.message) + " resize-y"}
            />
            <div className="mt-1 flex items-start justify-between gap-3 text-xs">
              <span className="text-amber-600">
                {form.message.length > 450 &&
                  "Long review: the website shows the first 8 lines with a “Read more” link."}
              </span>
              <span className="text-gray-400 shrink-0">{form.message.length} / 3000</span>
            </div>
          </Field>

          {anyTestiStyle && (
            <label className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                className="mt-0.5 w-4 h-4 accent-brand-600"
              />
              <span className="text-sm">
                <span className="block font-medium text-gray-700">Highlight this card</span>
                <span className="block text-xs text-gray-400">
                  Gives the card a soft green tint, like the second card on the homepage.
                  {chosenPlacements.some((p) => p.style === "quote") && " (Not used on the Testimonials page.)"}
                </span>
              </span>
            </label>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {isEdit ? "Save Changes" : chosen.length > 1 ? `Publish to ${chosen.length} pages` : "Publish to Website"}
          </button>
        </div>
      </aside>
    </>
  );
}

function Field({ label, children, error, hint, required }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
        {hint && <span className="text-gray-400 font-normal"> — {hint}</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

function inputCls(error) {
  return `w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 transition-colors ${
    error ? "border-red-300 focus:ring-red-100" : "border-gray-200 focus:border-brand-400 focus:ring-brand-100"
  }`;
}
