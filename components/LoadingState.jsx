"use client";

/**
 * Generic inline loading/empty-state block, reused anywhere a section
 * has no data yet (waiting for first analysis, waiting for figures, etc).
 */
export default function LoadingState({ title, subtitle, spinning = true }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      {spinning && (
        <div className="w-8 h-8 border-2 border-border border-t-accent rounded-full animate-spin mb-4" />
      )}
      <p className="text-sm font-medium text-text-primary">{title}</p>
      {subtitle && (
        <p className="text-xs text-text-secondary mt-1 max-w-sm">{subtitle}</p>
      )}
    </div>
  );
}