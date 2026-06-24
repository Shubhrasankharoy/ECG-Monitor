"use client";

import { APP_NAME } from "../lib/constants";

export default function Navbar({ socketConnected, deviceConnected }) {
  return (
    <header className="sticky top-0 z-50 bg-card-bg/95 backdrop-blur border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-text-primary leading-tight">
              {APP_NAME}
            </h1>
            <p className="text-xs text-text-secondary leading-tight hidden sm:block">
              Real-time ECG monitoring &amp; analysis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge
            label="Server"
            ok={socketConnected}
            okText="Connected"
            badText="Reconnecting"
          />
          <StatusBadge
            label="Device"
            ok={deviceConnected}
            okText="Connected"
            badText="Disconnected"
          />
        </div>
      </div>
    </header>
  );
}

function StatusBadge({ label, ok, okText, badText }) {
  return (
    <div className={ok ? "badge-success" : "badge-alert"}>
      <span
        className={`w-1.5 h-1.5 rounded-full ${ok ? "bg-success" : "bg-alert"} animate-pulse`}
      />
      <span className="hidden sm:inline">{label}:</span>
      <span>{ok ? okText : badText}</span>
    </div>
  );
}

function LogoMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#1E3A5F" />
      <path
        d="M4 17h4l2-6 3 12 2.5-9 1.5 3h11"
        stroke="#22D17B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}