// src/api.js
// Talks to the backend Express API. Base URL can be overridden via
// VITE_API_BASE_URL at build time for non-local deployments.

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${method} ${path} failed (${res.status}): ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  listMeetings: () => request("/meetings"),
  getMeeting: (id) => request(`/meetings/${id}`),
  summarize: (id) => request(`/summarize/${id}`, { method: "POST" }),
  listActionItems: (status) => request(`/action-items${status ? `?status=${status}` : ""}`),
  updateActionItem: (id, data) => request(`/action-items/${id}`, { method: "PATCH", body: data }),
  deleteActionItem: (id) => request(`/action-items/${id}`, { method: "DELETE" }),
  createActionItem: (data) => request("/action-items", { method: "POST", body: data }),
  health: () => request("/health"),
};
