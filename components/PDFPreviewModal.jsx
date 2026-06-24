"use client";

import { useState, useEffect, useCallback } from "react";
import { ENDPOINTS } from "../lib/constants";

/**
 * "Preview Report" button + modal showing the generated PDF inline
 * (scrollable, multi-page, via an <iframe> pointed at the preview
 * endpoint's PDF response — no download required to view it).
 */
export default function PDFPreviewModal({ disabled, onFiguresLoaded }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pdfUrl, setPdfUrl] = useState(null);

  const generatePreview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fire both in parallel: the gallery's JSON figures + the PDF blob.
      const [dataRes, pdfRes] = await Promise.all([
        fetch(ENDPOINTS.reportPreview.replace("/preview", "/data")),
        fetch(ENDPOINTS.reportPreview),
      ]);

      if (!pdfRes.ok) {
        const body = await pdfRes.json().catch(() => ({}));
        throw new Error(body.error || "Failed to generate preview");
      }

      const blob = await pdfRes.blob();
      const url = window.URL.createObjectURL(blob);
      setPdfUrl(url);

      if (dataRes.ok && onFiguresLoaded) {
        const data = await dataRes.json();
        onFiguresLoaded(data.figures || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onFiguresLoaded]);

  const handleOpen = () => {
    setOpen(true);
    generatePreview();
  };

  const handleClose = () => {
    setOpen(false);
    if (pdfUrl) {
      window.URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
  };

  useEffect(() => {
    return () => {
      if (pdfUrl) window.URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  return (
    <>
      <button
        onClick={handleOpen}
        disabled={disabled}
        className="px-4 py-2 rounded-lg border border-border bg-card-bg text-text-primary text-sm font-medium hover:border-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Preview Report
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-card-bg border border-border rounded-xl w-full max-w-3xl h-[85vh] flex flex-col overflow-hidden shadow-card">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h3 className="text-sm font-semibold text-text-primary">Report Preview</h3>
              <button
                onClick={handleClose}
                className="text-text-secondary hover:text-text-primary text-lg leading-none px-2"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-hidden bg-dark-bg">
              {loading && (
                <div className="flex flex-col items-center justify-center h-full gap-3">
                  <div className="w-8 h-8 border-2 border-border border-t-accent rounded-full animate-spin" />
                  <p className="text-sm text-text-secondary">Generating report...</p>
                </div>
              )}

              {error && !loading && (
                <div className="flex items-center justify-center h-full px-6 text-center">
                  <p className="text-sm text-alert">{error}</p>
                </div>
              )}

              {pdfUrl && !loading && !error && (
                <iframe src={pdfUrl} title="Report Preview" className="w-full h-full" />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}