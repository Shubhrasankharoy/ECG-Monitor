"use client";

/**
 * Inline status strip used inside the ECG chart card — shows device
 * connection + lead-off warning together, distinct from the navbar's
 * server/device badges (this is specifically about signal acquisition).
 */
export default function ConnectionStatus({ deviceConnected, leadOff }) {
  if (!deviceConnected) {
    return (
      <div className="badge-alert">
        <span className="w-1.5 h-1.5 rounded-full bg-alert animate-pulse" />
        Device not connected
      </div>
    );
  }

  if (leadOff) {
    return (
      <div className="badge-alert">
        <span className="w-1.5 h-1.5 rounded-full bg-alert animate-pulse" />
        Lead off — check electrodes
      </div>
    );
  }

  return (
    <div className="badge-success">
      <span className="w-1.5 h-1.5 rounded-full bg-success" />
      Signal acquiring
    </div>
  );
}