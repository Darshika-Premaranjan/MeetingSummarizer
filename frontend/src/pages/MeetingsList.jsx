import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import "./MeetingsList.css";

const STATUS_LABEL = {
  in_progress: "Recording",
  processing: "Summarizing…",
  completed: "Ready",
  failed: "Failed",
};

const PLATFORM_LABEL = {
  "google-meet": "Google Meet",
  teams: "Microsoft Teams",
  other: "Meeting",
};

export default function MeetingsList() {
  const [meetings, setMeetings] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listMeetings()
      .then((data) => !cancelled && setMeetings(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="empty-state">
        <p className="empty-state__title">Can't reach the backend.</p>
        <p className="empty-state__body">{error}</p>
        <p className="empty-state__body">
          Make sure the backend is running on the URL set in <code>VITE_API_BASE_URL</code>.
        </p>
      </div>
    );
  }

  if (!meetings) {
    return <p className="loading-line">Loading meetings…</p>;
  }

  if (meetings.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state__title">No meetings yet.</p>
        <p className="empty-state__body">
          Turn on the extension, then join a Google Meet or Microsoft Teams call — it'll show up
          here once it starts.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="page-title">Meetings</h1>
      <ul className="meeting-list">
        {meetings.map((m) => (
          <li key={m.id}>
            <Link to={`/meetings/${m.id}`} className="meeting-row">
              <div className="meeting-row__main">
                <p className="meeting-row__title">{m.title}</p>
                <p className="meeting-row__meta">
                  {PLATFORM_LABEL[m.platform] || m.platform} ·{" "}
                  {new Date(m.startedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
              <div className="meeting-row__side">
                {m._count?.actionItems > 0 && (
                  <span className="chip chip--accent">{m._count.actionItems} action items</span>
                )}
                <span className={`chip chip--status chip--${m.status}`}>
                  {STATUS_LABEL[m.status] || m.status}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
