// lib/api.js
// Thin wrapper around fetch calls to the backend. Shared by content.js,
// background.js, and popup.js. Base URL is configurable via chrome.storage
// so the extension can point at localhost during development or a deployed
// server in production, without rebuilding.

const DEFAULT_API_BASE_URL = "http://localhost:4000/api";

async function getApiBaseUrl() {
  const { apiBaseUrl } = await chrome.storage.local.get("apiBaseUrl");
  return apiBaseUrl || DEFAULT_API_BASE_URL;
}

async function apiRequest(path, { method = "GET", body } = {}) {
  const base = await getApiBaseUrl();
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${method} ${path} failed: ${res.status} ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

const MeetingApi = {
  createMeeting: (data) => apiRequest("/meetings", { method: "POST", body: data }),
  endMeeting: (id) => apiRequest(`/meetings/${id}/end`, { method: "POST" }),
  getMeeting: (id) => apiRequest(`/meetings/${id}`),
  listMeetings: () => apiRequest("/meetings"),
  addSegment: (meetingId, segment) =>
    apiRequest(`/transcripts/${meetingId}/segment`, { method: "POST", body: segment }),
  summarize: (meetingId) => apiRequest(`/summarize/${meetingId}`, { method: "POST" }),
  listActionItems: (status) =>
    apiRequest(`/action-items${status ? `?status=${status}` : ""}`),
  updateActionItem: (id, data) =>
    apiRequest(`/action-items/${id}`, { method: "PATCH", body: data }),
};

// Exposed as a global since extension scripts aren't ES modules by default.
self.MeetingApi = MeetingApi;
self.getApiBaseUrl = getApiBaseUrl;
