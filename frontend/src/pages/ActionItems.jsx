import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import "./ActionItems.css";

const FILTERS = [
  { key: "open", label: "Open" },
  { key: "done", label: "Done" },
  { key: "all", label: "All" },
];

export default function ActionItems() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("open");
  const [error, setError] = useState(null);

  async function load(currentFilter) {
    try {
      const data = await api.listActionItems(currentFilter === "all" ? null : currentFilter);
      setItems(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load(filter);
  }, [filter]);

  async function toggleDone(item) {
    const nextStatus = item.status === "done" ? "open" : "done";
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus } : i)));
    try {
      await api.updateActionItem(item.id, { status: nextStatus });
    } catch (err) {
      setError(err.message);
      load(filter); // revert on failure by reloading from source of truth
    }
  }

  if (error) return <p className="empty-state__body">{error}</p>;
  if (!items) return <p className="loading-line">Loading action items…</p>;

  return (
    <div>
      <h1 className="page-title">Action items</h1>

      <div className="filter-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`filter-pill ${filter === f.key ? "is-active" : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state__title">Nothing here.</p>
          <p className="empty-state__body">
            {filter === "open"
              ? "No open action items — you're caught up."
              : "No action items match this filter yet."}
          </p>
        </div>
      ) : (
        <ul className="task-list">
          {items.map((item) => (
            <li key={item.id} className={`task-row ${item.status === "done" ? "is-done" : ""}`}>
              <button
                className="task-row__check"
                onClick={() => toggleDone(item)}
                aria-label={item.status === "done" ? "Mark as open" : "Mark as done"}
              >
                {item.status === "done" ? "✓" : ""}
              </button>
              <div className="task-row__body">
                <p className="task-row__desc">{item.description}</p>
                <p className="task-row__meta">
                  <Link to={`/meetings/${item.meeting.id}`}>{item.meeting.title}</Link>
                  {item.assigneeName && ` · ${item.assigneeName}`}
                  {item.dueDate && ` · due ${new Date(item.dueDate).toLocaleDateString()}`}
                  {item.remindersSent > 0 && ` · reminded ${item.remindersSent}×`}
                </p>
              </div>
              <span className={`priority-dot priority-dot--${item.priority}`} title={item.priority} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
