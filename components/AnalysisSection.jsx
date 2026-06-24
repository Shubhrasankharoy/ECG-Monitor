"use client";

import ResultCard from "./ResultCard";
import LoadingState from "./LoadingState";
import { humanizeKey, scoreToTone } from "../lib/format";
import { SAMPLES_PER_ANALYSIS } from "../lib/constants";

/**
 * Renders ALL metrics + health indicators + wellness scores + warnings +
 * classifications returned by the backend, dynamically. No metric names
 * are hardcoded here — any new key added to ecg_processor.py's output
 * automatically appears, in both the Metrics grid and the Health &
 * Wellness grid, with zero changes needed to this file.
 */
export default function AnalysisSection({ analysisResult, isAnalyzing, analysisError }) {
  if (!analysisResult && !isAnalyzing) {
    return (
      <section className="card p-4 sm:p-5">
        <LoadingState
          title={`Waiting for ${SAMPLES_PER_ANALYSIS.toLocaleString()} samples...`}
          subtitle="Analysis begins automatically once the rolling buffer is full."
        />
      </section>
    );
  }

  return (
    <section className="card p-4 sm:p-5 space-y-6">
      <AnalysisStatusBar
        analysisResult={analysisResult}
        isAnalyzing={isAnalyzing}
        analysisError={analysisError}
      />

      {analysisError && (
        <p className="text-sm text-alert bg-alert/10 border border-alert/30 rounded-lg px-3 py-2">
          {analysisError}
        </p>
      )}

      {analysisResult && (
        <>
          {Array.isArray(analysisResult.warnings) && analysisResult.warnings.length > 0 && (
            <div className="space-y-1.5">
              {analysisResult.warnings.map((w, i) => (
                <p
                  key={i}
                  className="text-xs text-warning bg-warning/10 border border-warning/30 rounded-lg px-3 py-2"
                >
                  ⚠ {w}
                </p>
              ))}
            </div>
          )}

          <DynamicGrid title="Metrics" data={analysisResult.metrics} />
          <DynamicGrid
            title="Health & Wellness Indicators"
            data={analysisResult.health_indicators}
            isHealthIndicator
          />
          <ClassificationsList classifications={analysisResult.classifications} />
        </>
      )}
    </section>
  );
}

function AnalysisStatusBar({ analysisResult, isAnalyzing, analysisError }) {
  let line;
  if (isAnalyzing) {
    line = (
      <span className="flex items-center gap-2 text-accent">
        <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
        Running analysis...
      </span>
    );
  } else if (analysisResult?.timestamp) {
    const dt = new Date(analysisResult.timestamp * 1000);
    const formatted = dt.toLocaleString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour12: false,
    });
    line = (
      <span className="text-text-secondary">
        Last Analysis: <span className="text-text-primary font-mono">{formatted}</span>
      </span>
    );
  } else if (analysisError) {
    line = <span className="text-alert">Last analysis failed</span>;
  } else {
    line = <span className="text-text-secondary">No analysis yet</span>;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
      {line}
      <span className="text-text-secondary">
        Samples Used:{" "}
        <span className="text-text-primary font-mono">
          {analysisResult?.sampleCount ?? "—"}
        </span>
      </span>
    </div>
  );
}

function DynamicGrid({ title, data, isHealthIndicator = false }) {
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold text-text-primary mb-3">{title}</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {Object.entries(data).map(([key, val]) => {
          const label = humanizeKey(key);

          if (isHealthIndicator && val && typeof val === "object" && "score" in val) {
            return (
              <ResultCard
                key={key}
                label={label}
                value={val.label ?? val.score}
                unit={val.label ? `(${val.score})` : undefined}
                emoji={val.emoji}
                tone={scoreToTone(val.score)}
              />
            );
          }

          if (val && typeof val === "object" && "value" in val) {
            return (
              <ResultCard key={key} label={label} value={val.value} unit={val.unit} />
            );
          }

          // Fallback for any value shape we didn't anticipate — still
          // renders something useful instead of breaking.
          return (
            <ResultCard
              key={key}
              label={label}
              value={typeof val === "object" ? JSON.stringify(val) : String(val)}
            />
          );
        })}
      </div>
    </div>
  );
}

function ClassificationsList({ classifications }) {
  if (!Array.isArray(classifications) || classifications.length === 0) {
    return (
      <div>
        <h3 className="text-sm font-semibold text-text-primary mb-2">Arrhythmia Classifications</h3>
        <p className="text-xs text-text-secondary">No arrhythmia events flagged in this window.</p>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-text-primary mb-2">Arrhythmia Classifications</h3>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="bg-dark-bg/60 text-text-secondary">
            <tr>
              <th className="text-left px-3 py-2 font-medium">Beat #</th>
              <th className="text-left px-3 py-2 font-medium">RR (s)</th>
              <th className="text-left px-3 py-2 font-medium">Classification</th>
            </tr>
          </thead>
          <tbody>
            {classifications.map((c, i) => (
              <tr key={i} className="border-t border-border">
                <td className="px-3 py-2 font-mono">{c.beat}</td>
                <td className="px-3 py-2 font-mono">{c.rrSeconds}</td>
                <td className="px-3 py-2 text-alert">{c.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}