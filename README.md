# MeetingSummarizer

A Chrome extension that detects active Google Meet / Microsoft Teams calls, transcribes them in real time, and uses an LLM to generate summaries, key decisions, and action items, with automated follow-up reminders for outstanding tasks.

Built a Chrome MV3 extension with platform-specific adapters for Google Meet and Microsoft Teams, using DOM polling to detect call start/end without relying on either platform's unstable internal APIs
Designed a pluggable provider architecture so the LLM (OpenAI or Anthropic) and the speech-to-text engine (browser-native Web Speech API or Whisper) can be swapped via a single config value, with no code changes
Built a Node/Express + Prisma (SQLite) backend exposing REST APIs for meeting lifecycle, transcript ingestion, AI-driven summarization, and action-item management
Implemented a cron-based reminder service that detects overdue or upcoming action items and sends email or logged notifications
Built a React/Vite dashboard with a two-pane meeting view contrasting the raw transcript against the AI-distilled summary and action items

Stack: JavaScript/Node.js, Express, Prisma, SQLite, React, Chrome Extensions (Manifest V3), OpenAI API, Anthropic API, Web Speech API
