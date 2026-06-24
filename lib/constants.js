// Centralized frontend constants — no hardcoded URLs scattered across components.

// In the browser, this resolves relative to the current origin automatically
// (same Next.js app serves both API routes and WebSocket), so we don't need
// a separate "SERVER" base URL for same-origin requests.
export const API_BASE = "";

export const ENDPOINTS = {
  reportPreview: `${API_BASE}/api/report/preview`,
  reportDownload: `${API_BASE}/api/report/download`,
};

export const WS_PATH = "/ws/ecg";

// Must match backend's MAX_BUFFER in lib/ecgState.js and fs in the same file.
export const SAMPLES_PER_ANALYSIS = 10000;
export const SAMPLING_RATE_HZ = 250;

// How many seconds of live waveform to show on the chart.
export const LIVE_WINDOW_SECONDS = 10;

export const APP_NAME = "ECG Monitor";