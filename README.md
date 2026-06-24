# ECG Monitor

Real-time ECG monitoring and analysis platform. ESP32 → WebSocket → Next.js
(custom server) → Python analysis pipeline → live dashboard + on-demand
PDF reports.

## Architecture

ESP32 (station mode, WiFi-provisioned)

│  wss://<your-app>/ws/ecg?role=device

▼

server.js (custom Next.js server, persistent WebSocket)

│  rolling 10,000-sample buffer

│  broadcasts live samples to all role=frontend clients

│  every 10k new samples → spawns python/ecg_processor.py (subprocess)

▼

Browser (role=frontend WebSocket via hooks/useECGSocket.js)

│  live waveform (ECGChart.jsx)

│  dynamic metrics/health/wellness (AnalysisSection.jsx)

│  on-demand figures + PDF (AnalysisGallery.jsx, PDFPreviewModal.jsx,

│  DownloadReport.jsx → /api/report/* routes → python/report_generator.py)

Analysis is fully automatic and sequential: the buffer fills, one Python
analysis run happens, results are broadcast, and the next run won't start
until both a fresh 10,000 samples have arrived AND the previous run has
finished. Matplotlib figures and the PDF are **not** generated on every
cycle — only when the user clicks Preview or Download, using the most
recently completed analysis window.

## Prerequisites

- Node.js 18+
- Python 3.10+ (3.14 used in development; any modern version with wheel
  support for numpy/scipy/matplotlib/reportlab works)

## Setup

```bash
git clone <your-repo-url>
cd ecg-monitor

npm install

python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

## package.json scripts (REQUIRED CHANGE)

`create-next-app` generates scripts that run Next.js's built-in server
(`next dev` / `next start`), which has **no WebSocket support** and will
never receive ESP32 data. Replace the `scripts` section of `package.json`
with:

```json
"scripts": {
  "dev": "node server.js",
  "build": "next build",
  "start": "node server.js"
}
```

`npm run build` still uses `next build` (compiles the Next.js app as
normal); only `dev` and `start` need to launch `server.js` instead, since
that's what actually starts the HTTP+WebSocket server (which internally
calls into Next.js's request handler — see `server.js`).

## Running locally

```bash
# one-time build of the Next.js app
npm run build

# start the custom server (serves the built app + WebSocket)
npm start
```

Or for active development with hot-reload:

```bash
npm run dev
```

The app runs on `http://localhost:3000`, with the WebSocket endpoint at
`ws://localhost:3000/ws/ecg`.

- ESP32 connects to: `ws://<host>/ws/ecg?role=device`
- Browser connects to: `ws://<host>/ws/ecg?role=frontend` (handled
  automatically by `hooks/useECGSocket.js` — no manual setup needed)

## Environment variables

| Variable     | Purpose                                                              | Default                          |
|--------------|-----------------------------------------------------------------------|-----------------------------------|
| `PORT`       | HTTP/WebSocket server port                                            | `3000`                            |
| `PYTHON_BIN` | Python executable used to spawn analysis scripts                      | `python` (Windows) / `python3` (else) |
| `NODE_ENV`   | `production` disables Next.js dev mode in `server.js`                 | unset (dev mode)                  |

## Deploying to Railway

1. Push this repo to GitHub (or connect Railway directly to your local
   repo via the Railway CLI).
2. Create a new Railway project from the repo.
3. Railway auto-detects Node — confirm/set the **Build Command** and
   **Start Command** in the Railway service settings:
   - Build: `npm install && pip install -r requirements.txt && npm run build`
   - Start: `npm start`
4. Set `PYTHON_BIN=python3` as an environment variable in Railway (Linux
   containers use `python3`, not `python`).
5. Railway provides `PORT` automatically — `server.js` already reads
   `process.env.PORT`, no change needed.
6. Once deployed, your public WebSocket URL is:
   `wss://<your-app>.up.railway.app/ws/ecg?role=device` — this is what
   gets hardcoded into the ESP32 firmware as the server endpoint to
   connect to (after WiFi provisioning via the captive portal).

**Note:** Railway's default build image includes Python, but if the build
fails to find `pip`/`python3`, you may need to add a `nixpacks.toml` to
explicitly request a Python provider alongside Node — let me know if you
hit that and I'll provide one.

## Project structure

ecg-monitor/

├── server.js                  # custom server: HTTP + WebSocket

├── lib/

│   ├── ecgState.js             # shared in-memory buffer/state singleton

│   ├── pythonRunner.js         # spawns Python subprocesses

│   ├── constants.js            # frontend constants

│   └── format.js               # shared label-formatting helpers

├── python/

│   ├── ecg_processor.py        # core analysis engine (metrics only, fast path)

│   ├── generate_report_assets.py  # analysis + figures (on-demand path)

│   └── report_generator.py     # PDF builder (ReportLab)

├── hooks/

│   └── useECGSocket.js         # frontend WebSocket client + state

├── components/                 # UI components (all dynamic, no hardcoded metrics)

├── app/

│   ├── page.jsx                 # main dashboard

│   ├── report-preview/page.jsx  # standalone PDF preview route

│   └── api/

│       ├── report/preview/route.js

│       ├── report/download/route.js

│       ├── report/data/route.js

│       └── figures/[name]/route.js

└── generated/

├── figures/                 # PNGs from matplotlib (on-demand)

└── reports/                 # PDFs from reportlab (on-demand)

## Disclaimer

This platform provides wellness insight (stress, fatigue, HRV, etc.) based
on ECG signal analysis. It is **not** a diagnostic medical device and
should not be used as one.


## Some Extra Points

1 Why dynamic, not hardcoded: every table/section walks result["metrics"], result["health_indicators"], result["analysis_text"] etc. with plain dict iteration + a humanize_key() formatter — so if you later add e.g. metrics["newArrhythmiaScore"] in ecg_processor.py, it shows up in the PDF automatically as "New Arrhythmia Score" with zero changes needed here.

2 Key behaviors:

- socketConnected = is this browser tab's WebSocket open at all; connected = is the ESP32 actually connected to the backend. These are different things and the UI should show both distinctly (e.g. "Server: connected, Device: disconnected" is a valid, useful state).
- liveSamples self-trims to a rolling 10-second window using each sample's arrival timestamp, so ECGChart.jsx can just render whatever's in this array without doing its own windowing logic.
- Reconnects automatically with capped exponential backoff if the WebSocket drops (e.g. server restart, network blip) — matches your earlier requirement "auto reconnect."
- On analysisStarted/analysisUpdate/analysisError, this hook is the single source of truth for the "Last Analysis: waiting / running / complete" state the UI needs.