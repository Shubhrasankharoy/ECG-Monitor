const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const { WebSocketServer } = require("ws");

const {
  state,
  pushSample,
  shouldTriggerAnalysis,
  snapshotBufferForAnalysis,
  broadcastToFrontend,
} = require("./lib/ecgState");

const { runAnalysis } = require("./lib/pythonRunner");

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = process.env.PORT || 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// ── Server-side signal filters ───────────────────────────────────────────────
// Exact same coefficients as the reference ECGChart.jsx useSignalProcessor().
// Applied to every sample as it arrives, before broadcasting to frontend.
// Raw value is always stored in the buffer for Python analysis unchanged.

const filterState = {
  movAvgBuf: [],
  hpPrevIn: 0,
  hpPrevOut: 0,
  lpPrev: 0,
};

function movingAvg(x) {
  filterState.movAvgBuf.push(x);
  if (filterState.movAvgBuf.length > 5) filterState.movAvgBuf.shift();
  return filterState.movAvgBuf.reduce((a, b) => a + b, 0) / filterState.movAvgBuf.length;
}

function highPass(x) {
  const y = 0.99 * (filterState.hpPrevOut + x - filterState.hpPrevIn);
  filterState.hpPrevIn = x;
  filterState.hpPrevOut = y;
  return y;
}

function lowPass(x) {
  const y = 0.3 * x + 0.7 * filterState.lpPrev;
  filterState.lpPrev = y;
  return y;
}

function processSignal(rawValue) {
  return lowPass(highPass(movingAvg(rawValue)));
}

function resetFilters() {
  filterState.movAvgBuf = [];
  filterState.hpPrevIn = 0;
  filterState.hpPrevOut = 0;
  filterState.lpPrev = 0;
}

// ── Batch broadcaster ────────────────────────────────────────────────────────
// Accumulate filtered samples here and flush every 50ms (~12-13 samples).
// This keeps the graph smooth at 250 Hz without hammering the WebSocket
// with 250 individual messages/sec or causing React to re-render 250x/sec.
// Raw data still flows into the buffer at full 250 Hz — batching only
// affects what goes to the frontend display.

const BROADCAST_INTERVAL_MS = 50;
let pendingBatch = [];

function flushBatch() {
  if (pendingBatch.length === 0) return;
  broadcastToFrontend({ type: "batch", samples: pendingBatch });
  pendingBatch = [];
}

// ── Main app ─────────────────────────────────────────────────────────────────

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    const { pathname, query } = parse(req.url, true);
    if (pathname !== "/ws/ecg") return; // let HMR and others pass through untouched
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.role = query.role === "device" ? "device" : "frontend";
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws) => {
    if (ws.role === "device") {
      handleDeviceConnection(ws);
    } else {
      handleFrontendConnection(ws);
    }
  });

  // Flush batched filtered samples to frontend at fixed interval
  setInterval(flushBatch, BROADCAST_INTERVAL_MS);

  function handleDeviceConnection(ws) {
    state.deviceConnected = true;
    resetFilters(); // fresh filter state for each new device connection
    console.log("[WS] Device connected");
    broadcastToFrontend({ type: "connectionStatus", connected: true });

    ws.on("message", (raw) => {
      let data;
      try { data = JSON.parse(raw.toString()); } catch { return; }

      const now = Date.now();

      if (data.status === "lead_off") {
        broadcastToFrontend({ type: "leadStatus", status: "lead_off" });
        return;
      }

      if (data.status === "ok" && typeof data.value === "number") {
        // 1. Store RAW value for Python analysis (untouched)
        pushSample(data.value, now);

        // 2. Apply filters for display
        const filtered = processSignal(data.value);

        // 3. Accumulate filtered value into the broadcast batch
        pendingBatch.push({ value: filtered, timestamp: now });

        // 4. Trigger analysis if conditions are met
        if (shouldTriggerAnalysis()) {
          triggerAnalysis();
        }
      }
    });
    const pingInterval = setInterval(() => {
      if (ws.readyState === ws.OPEN) {
        ws.ping();
      } else {
        clearInterval(pingInterval);
      }
    }, 5000);
    
    ws.on("pong", () => {
      // device is alive, do nothing
    });

    ws.on("close", () => {
      state.deviceConnected = false;
      console.log("[WS] Device disconnected");
      broadcastToFrontend({ type: "connectionStatus", connected: false });
    });

    ws.on("error", () => {
      state.deviceConnected = false;
      broadcastToFrontend({ type: "connectionStatus", connected: false });
    });
  }

  function handleFrontendConnection(ws) {
    state.frontendClients.add(ws);

    ws.send(JSON.stringify({
      type: "connectionStatus",
      connected: state.deviceConnected,
    }));

    if (state.lastResult) {
      ws.send(JSON.stringify({
        type: "analysisUpdate",
        result: state.lastResult,
      }));
    }

    ws.on("close", () => state.frontendClients.delete(ws));
    ws.on("error", () => state.frontendClients.delete(ws));
  }

  async function triggerAnalysis() {
    state.isAnalyzing = true;
    state.samplesSinceLastAnalysis = 0;

    const window = snapshotBufferForAnalysis();
    broadcastToFrontend({ type: "analysisStarted" });

    try {
      const result = await runAnalysis(window);
      state.lastResult = result;
      state.lastAnalyzedWindow = window;
      broadcastToFrontend({ type: "analysisUpdate", result });
    } catch (err) {
      console.error("[Analysis] Failed:", err.message);
      broadcastToFrontend({
        type: "analysisError",
        message: "Analysis failed. Will retry on next full buffer.",
      });
    } finally {
      state.isAnalyzing = false;
    }
  }

  httpServer.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
    console.log(`> WebSocket endpoint: ws://${hostname}:${port}/ws/ecg`);
  });
});