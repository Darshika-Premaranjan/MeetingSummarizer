import React from "react";
import { Routes, Route, NavLink } from "react-router-dom";
import MeetingsList from "./pages/MeetingsList.jsx";
import MeetingDetail from "./pages/MeetingDetail.jsx";
import ActionItems from "./pages/ActionItems.jsx";
import "./App.css";

export default function App() {
  return (
    <div className="shell">
      <header className="shell__header">
        <div className="shell__brand">
          <span className="shell__mark" aria-hidden="true">
            ●
          </span>
          <span className="shell__title">Meeting Summarizer</span>
        </div>
        <nav className="shell__nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "is-active" : "")}>
            Meetings
          </NavLink>
          <NavLink to="/actions" className={({ isActive }) => (isActive ? "is-active" : "")}>
            Action items
          </NavLink>
        </nav>
      </header>

      <main className="shell__main">
        <Routes>
          <Route path="/" element={<MeetingsList />} />
          <Route path="/meetings/:id" element={<MeetingDetail />} />
          <Route path="/actions" element={<ActionItems />} />
        </Routes>
      </main>
    </div>
  );
}
