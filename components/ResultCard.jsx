"use client";

/**
 * Renders a single metric or health-indicator value, dynamically,
 * regardless of shape. Used by AnalysisSection so new keys returned
 * by the Python pipeline show up automatically — no per-metric
 * components needed.
 */
export default function ResultCard({ label, value, unit, emoji, tone = "neutral" }) {
  const toneClasses = {
    neutral: "border-border",
    good: "border-success/40",
    warn: "border-warning/40",
    bad: "border-alert/40",
  };

  return (
    <div className={`rounded-lg border ${toneClasses[tone] || toneClasses.neutral} bg-dark-bg/40 px-3.5 py-3`}>
      <p className="text-[11px] uppercase tracking-wide text-text-secondary mb-1">{label}</p>
      <p className="text-lg font-semibold text-text-primary leading-tight">
        {value}
        {unit ? <span className="text-xs text-text-secondary font-normal ml-1">{unit}</span> : null}
        {emoji ? <span className="ml-1.5">{emoji}</span> : null}
      </p>
    </div>
  );
}