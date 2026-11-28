// Reviews / testimonials — every review on the public website, managed by the
// owner in the dashboard and stored in the shared MySQL `testimonials` table via
// testimonials_api.php. Each review belongs to one "placement": a review section
// on one page (homepage, testimonials page, offering pages, partnership page).
//
// Configure the endpoint in .env.local:
//   NEXT_PUBLIC_TESTIMONIALS_API=http://localhost/Clans/testimonials_api.php
// If unset, it falls back to testimonials_api.php next to NEXT_PUBLIC_POSTS_API.
//
// Review shape:
//   { id, placement, name, role, message, rating: 0-5 (0 = no stars),
//     photo, featured, hidden, date }
// Placement shape (from the API): { key, page, section, style: "testi"|"quote", path }

import { withKey } from "./apiConfig";

export const TESTIMONIALS_API = (() => {
  if (process.env.NEXT_PUBLIC_TESTIMONIALS_API) return process.env.NEXT_PUBLIC_TESTIMONIALS_API;
  try {
    const u = new URL(process.env.NEXT_PUBLIC_POSTS_API);
    return u.origin + u.pathname.replace(/[^/]*$/, "") + "testimonials_api.php";
  } catch {
    return "";
  }
})();

// Base URL of the public site (API URL minus its filename).
export const SITE_BASE = TESTIMONIALS_API.replace(/[^/]*$/, "");

// Photos are data URLs, absolute URLs, or site-relative paths such as
// "image/customer Photo/1.webp".
export function photoSrc(photo) {
  if (!photo) return "";
  if (/^(https?:|data:)/.test(photo)) return photo;
  return SITE_BASE + photo.split("/").map(encodeURIComponent).join("/");
}

export function pageUrl(placement) {
  return placement?.path ? SITE_BASE + placement.path : SITE_BASE;
}

async function call(query = "", options = {}) {
  if (!TESTIMONIALS_API) throw new Error("Reviews API not configured.");
  const res = await fetch(`${TESTIMONIALS_API}${query}`, {
    cache: "no-store",
    ...options,
    headers: withKey(options.headers),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function post(query, body) {
  return call(query, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

// Returns { placements: [...], testimonials: [...] }.
export async function getTestimonials() {
  const data = await call();
  return {
    placements: Array.isArray(data.placements) ? data.placements : [],
    testimonials: Array.isArray(data.testimonials) ? data.testimonials : [],
  };
}

// data.placements: array of placement keys — one review is created on each.
export async function addTestimonial(data) {
  return (await post("?action=create", data)).testimonials;
}

export async function updateTestimonial(id, data) {
  return (await post(`?action=update&id=${id}`, data)).testimonial;
}

export async function deleteTestimonial(id) {
  await post(`?action=delete&id=${id}`);
  return id;
}

export async function toggleTestimonialHidden(id) {
  return (await post(`?action=toggle&id=${id}`)).testimonial;
}

export async function moveTestimonial(id, dir) {
  await post(`?action=move&id=${id}&dir=${dir === "up" ? "up" : "down"}`);
}
