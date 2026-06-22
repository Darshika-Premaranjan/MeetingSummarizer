# AI Meeting Summarizer

A Chrome extension + backend + dashboard that listens to Google Meet and Microsoft
Teams calls, transcribes them, and uses an LLM to generate a summary, key
decisions, and action items — with automatic follow-up reminders for anything
left open.

```
extension/   Chrome extension (MV3). Injects into Meet/Teams tabs, detects
             call start/end, transcribes speech, streams text to the backend.
backend/     Express + Prisma (SQLite) API. Stores meetings/transcripts,
             calls an LLM to summarize, runs a cron job for reminders.
frontend/    React (Vite) dashboard. Browse meetings, read transcripts side
             by side with the AI summary, manage action items.
```

## How it fits together

1. You turn the extension on once (popup toggle). It then watches every Meet/Teams
   tab you open.
2. When it detects you've joined a call, it creates a `Meeting` record on the
   backend and starts transcribing speech in real time.
3. When the call ends, the extension tells the backend, which calls the
   configured LLM (OpenAI or Claude) to produce a summary, key points,
   decisions, and action items.
4. The dashboard shows all of this. A cron job on the backend periodically
   checks for action items that are due soon or overdue and sends a reminder
   (email if SMTP is configured, otherwise logged).

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# edit .env: set LLM_PROVIDER (openai|anthropic) and the matching API key
npm install
npx prisma migrate dev --name init
npm run dev
```

Runs on `http://localhost:4000`. Health check: `GET /api/health`.

### 2. Frontend dashboard

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Runs on `http://localhost:5173`.

### 3. Extension

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**, select the `extension/` folder
4. Pin the extension, open the popup, make sure it's toggled **on**
5. Join a Google Meet or Teams call — recording starts automatically

The extension talks to `http://localhost:4000` by default. To point it at a
deployed backend instead, open the popup → **Backend settings** and change
the URL.

## Configuring the AI providers

Both the LLM (summarization) and the speech-to-text engine are pluggable —
swap providers by changing one env var, no code changes needed.

**LLM** (`backend/.env`):
```
LLM_PROVIDER=anthropic        # or "openai"
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6
```

**Speech-to-text** — chosen per-device in the extension popup, not in the backend env:
- **Web Speech API** (default, free): runs entirely in the browser, no API key needed.
  Real limitation: it transcribes through your microphone input, so it hears your own
  voice clearly and other participants only as well as your speakers/headset pick
  them up. Works well in shared rooms or if you're on speakerphone; less reliable for
  fully separate remote audio.
- **Whisper** (paid, more accurate): captures the tab's actual audio output (hears
  everyone in the call directly), chunks it, and sends it to the backend, which
  transcribes via OpenAI's Whisper API.
  **Status: scaffolded but not wired up end-to-end.** Tab audio capture from an MV3
  service worker requires an [offscreen document](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
  to actually hold the `MediaRecorder`, since service workers can't use `getUserMedia`-style
  APIs directly. `background/background.js` has the `chrome.tabCapture` call in place
  and clearly flags where the offscreen document needs to be added — see the comment in
  `startTabCapture()`. If you want Whisper mode working, that's the one piece left.

## Database

SQLite via Prisma, file lives at `backend/dev.db`. Schema is in
`backend/prisma/schema.prisma`. To inspect data visually:

```bash
cd backend
npx prisma studio
```

## Reminders

A cron job (`backend/src/jobs/reminderJob.js`) runs every 30 minutes by default
(`REMINDER_CRON` in `.env`) and checks for open action items due within 24 hours
or overdue, that haven't been reminded about in the last 12 hours. If SMTP is
configured it emails the assignee; otherwise it logs to the console so the
behavior is still observable without setting up email. Trigger it manually
anytime with:

```bash
curl -X POST http://localhost:4000/api/reminders/run-now
```

## Known limitations / honest caveats

- **Speaker attribution isn't implemented.** Both Meet's and Teams' caption DOM
  structures are obfuscated and change frequently, so transcript segments aren't
  reliably tagged with who said them. The LLM still extracts assignee names when
  someone is mentioned by name in the conversation itself (e.g. "Darshi, can you
  follow up on...").
- **Whisper mode needs the offscreen document wiring** described above before tab
  audio capture will actually work end-to-end.
- **Web Speech API requires Chrome** (or another browser implementing the same API)
  and a live internet connection, since Chrome's implementation sends audio to
  Google's servers for recognition — it isn't fully local/offline.
- The extension's "in call" detection relies on `aria-label` text matching, since
  Meet/Teams don't expose a stable public API for this. If either platform changes
  its UI significantly, the selectors in `lib/platform-meet.js` / `lib/platform-teams.js`
  may need updating.
