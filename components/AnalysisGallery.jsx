"use client";

import { useState, useEffect } from "react";
import LoadingState from "./LoadingState";

/**
 * Displays whatever figures came back in the latest preview/download
 * generation. Since figures are only generated on-demand (Preview/Download
 * click), this gallery starts empty and only populates once the user has
 * clicked Preview at least once. No figure count or names are hardcoded —
 * it renders however many {name, path} entries are in `figures`.
 */
export default function AnalysisGallery({ figures, loading }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [figures]);

  if (loading) {
    return (
      <section className="card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-text-primary mb-3">Analysis Charts Gallery</h2>
        <LoadingState title="Generating charts..." subtitle="This can take a few seconds." />
      </section>
    );
  }

  if (!Array.isArray(figures) || figures.length === 0) {
    return (
      <section className="card p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-text-primary mb-3">Analysis Charts Gallery</h2>
        <p className="text-xs text-text-secondary">
          No charts generated yet. Click &quot;Preview Report&quot; below to generate the latest analysis charts.
        </p>
      </section>
    );
  }

  const active = figures[activeIndex];

  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-text-primary mb-3">Analysis Charts Gallery</h2>

      <div className="rounded-lg overflow-hidden border border-border bg-dark-bg/40 mb-3">
        {/* served from /generated/figures via a static route — see note below */}
        <img
          src={`/api/figures/${encodeURIComponent(active.name)}?path=${encodeURIComponent(active.path)}`}
          alt={active.name}
          className="w-full h-auto block"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {figures.map((fig, i) => (
          <button
            key={fig.path}
            onClick={() => setActiveIndex(i)}
            className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              i === activeIndex
                ? "bg-accent/20 border-accent text-text-primary"
                : "bg-dark-bg/40 border-border text-text-secondary hover:text-text-primary"
            }`}
          >
            {fig.name}
          </button>
        ))}
      </div>
    </section>
  );
}