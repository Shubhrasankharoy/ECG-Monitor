/**
 * Shared in-memory ECG state — stored on `global` so it's the same
 * instance whether accessed from server.js or Next.js API routes,
 * even if the module is bundled/loaded multiple times by Next.js.
 */

const MAX_BUFFER = 10000;

if (!global.__ecgState) {
  global.__ecgState = {
    buffer: { samples: [], timestamps: [] },
    samplesSinceLastAnalysis: 0,
    isAnalyzing: false,
    lastResult: null,
    lastAnalyzedWindow: null,
    deviceConnected: false,
    frontendClients: new Set(),
    fs: 250,
  };
}

const state = global.__ecgState;

function pushSample(value, timestamp) {
  state.buffer.samples.push(value);
  state.buffer.timestamps.push(timestamp);
  if (state.buffer.samples.length > MAX_BUFFER) {
    state.buffer.samples.shift();
    state.buffer.timestamps.shift();
  }
  state.samplesSinceLastAnalysis += 1;
}

function shouldTriggerAnalysis() {
  return (
    !state.isAnalyzing &&
    state.buffer.samples.length >= MAX_BUFFER &&
    state.samplesSinceLastAnalysis >= MAX_BUFFER
  );
}

function snapshotBufferForAnalysis() {
  return {
    samples: state.buffer.samples.slice(-MAX_BUFFER),
    timestamps: state.buffer.timestamps.slice(-MAX_BUFFER),
    fs: state.fs,
  };
}

function broadcastToFrontend(messageObj) {
  const payload = JSON.stringify(messageObj);
  for (const client of state.frontendClients) {
    if (client.readyState === 1) {
      client.send(payload);
    }
  }
}

module.exports = {
  state,
  MAX_BUFFER,
  pushSample,
  shouldTriggerAnalysis,
  snapshotBufferForAnalysis,
  broadcastToFrontend,
};