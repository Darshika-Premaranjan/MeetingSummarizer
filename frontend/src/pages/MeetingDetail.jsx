import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api.js";
import "./MeetingDetail.css";

export default function MeetingDetail() {
  const { id } = useParams();
  const [meeting, setMeeting] = useState(null);
  const [error, setError] = useState(null);
  const [resummarizing, setResummarizing] = useState(false);

  async function load() {
    try {
      const data = await api.getMeeting(id);
      setMeeting(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // Poll while a meeting is still recording/processing so the page
    // updates itself once the summary lands, without a manual refresh.
    const interval = setInterval(() => {
      if (meeting && (meeting.status === "in_progress" || meeting.status === "processing")) {
        load();
      }
    }, 4000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, meeting?.status]);

  async function handleResummarize() {
    setResummarizing(true);
    try {
      const updated = await api.summarize(id);
      setMeeting(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setResummarizing(false);
    }
  }

  if (error) return <p className="empty-state__body">{error}</p>;
  if (!meeting) return <p className="loading-line">Loading meeting…</p>;

  const keyPoints = safeParseArray(meeting.summary?.keyPoints);
  const decisions = safeParseArray(meeting.summary?.decisions);
  const segments = meeting.transcript?.segments || [];

  return (
    <div>
      <Link to="/" className="back-link">
        ← All meetings
      </Link>

      <div className="meeting-header">
        <h1 className="meeting-header__title">{meeting.title}</h1>
        <p className="meeting-header__meta">
          {new Date(meeting.startedAt).toLocaleString()} ·{" "}
          {meeting.platform === "google-meet" ? "Google Meet" : "Microsoft Teams"}
        </p>
      </div>

      <div className="distill-grid">
        {/* RAW PANE: transcript, rendered in mono to feel spoken/unrefined */}
        <section className="pane pane--raw">
          <h2 className="pane__heading">Transcript</h2>
          {segments.length === 0 ? (
            <p className="pane__empty">
              {meeting.status === "in_progress"
                ? "Listening… text will appear here as people speak."
                : "No transcript was captured for this meeting."}
            </p>
          ) : (
            <div className="transcript-stream">
              {segments.map((seg) => (
                <p key={seg.id} className="transcript-line">
                  <span className="transcript-line__time">{formatMs(seg.startMs)}</span>
                  {seg.speaker && <span className="transcript-line__speaker">{seg.speaker}</span>}
                  {seg.text}
                </p>
              ))}
            </div>
          )}
        </section>

        {/* DISTILLED PANE: summary + action items, structured and serif-headed */}
        <section className="pane pane--distilled">
          {meeting.status === "processing" && (
            <p className="pane__empty">Distilling the summary now…</p>
          )}

          {meeting.status === "completed" && meeting.summary && (
            <>
              <h2 className="pane__heading pane__heading--serif">Summary</h2>
              <p className="summary-overview">{meeting.summary.overview}</p>

              {keyPoints.length > 0 && (
                <>
                  <h3 className="pane__subheading">Key points</h3>
                  <ul className="summary-list">
                    {keyPoints.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </>
              )}

              {decisions.length > 0 && (
                <>
                  <h3 className="pane__subheading">Decisions</h3>
                  <ul className="summary-list">
                    {decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </>
              )}

              <h3 className="pane__subheading">Action items</h3>
              {meeting.actionItems.length === 0 ? (
                <p className="pane__empty pane__empty--tight">No action items were found.</p>
              ) : (
                <ul className="action-list">
                  {meeting.actionItems.map((a) => (
                    <li key={a.id} className="action-list__item">
                      <span className={`priority-dot priority-dot--${a.priority}`} />
                      <div>
                        <p className="action-list__desc">{a.description}</p>
                        <p className="action-list__meta">
                          {a.assigneeName || "Unassigned"}
                          {a.dueDate && ` · due ${new Date(a.dueDate).toLocaleDateString()}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {meeting.status === "in_progress" && (
            <p className="pane__empty">
              The summary will be generated automatically once this meeting ends.
            </p>
          )}

          {(meeting.status === "completed" || meeting.status === "failed") && (
            <button className="btn-secondary" onClick={handleResummarize} disabled={resummarizing}>
              {resummarizing ? "Re-summarizing…" : "Re-run summary"}
            </button>
          )}

          {meeting.status === "failed" && (
            <p className="pane__empty pane__empty--error">
              Summarization failed last time. Check the backend logs for details, then try again.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function safeParseArray(jsonString) {
  if (!jsonString) return [];
  try {
    const parsed = JSON.parse(jsonString);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatMs(ms) {
  if (ms == null) return "";
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
