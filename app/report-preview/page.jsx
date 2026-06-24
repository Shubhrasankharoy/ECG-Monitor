"use client";

import { useState, useEffect } from "react";
import { ENDPOINTS } from "../../lib/constants";

/**
 * Dedicated full-page report preview, as an alternative route to the
 * modal (e.g. for sharing a direct link, or opening in a new tab).
 * Same underlying /api/report/preview endpoint as PDFPreviewModal.
 */
export default function ReportPreviewPage() {
    const [pdfUrl, setPdfUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let active = true;
        let objectUrl = null;

        async function load() {
            try {
                const res = await fetch(ENDPOINTS.reportPreview);
                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    throw new Error(body.error || "Failed to load report preview");
                }
                const blob = await res.blob();
                objectUrl = window.URL.createObjectURL(blob);
                if (active) setPdfUrl(objectUrl);
            } catch (err) {
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        }

        load();

        return () => {
            active = false;
            if (objectUrl) window.URL.revokeObjectURL(objectUrl);
        };
    }, []);

    return (
        <div className="min-h-screen flex flex-col bg-dark-bg">
            <header className="sticky top-0 z-10 bg-card-bg border-b border-border px-4 sm:px-6 py-3 flex items-center justify-between">
                <h1 className="text-sm font-semibold text-text-primary">ECG Report Preview</h1>

                <a href="/"
                    className="text-xs text-accent hover:underline"
                >
                    ← Back to dashboard
                </a>
            </header>

            <main className="flex-1 relative">
                {loading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                        <div className="w-8 h-8 border-2 border-border border-t-accent rounded-full animate-spin" />
                        <p className="text-sm text-text-secondary">Generating report...</p>
                    </div>
                )}

                {error && !loading && (
                    <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
                        <p className="text-sm text-alert">{error}</p>
                    </div>
                )}

                {pdfUrl && !loading && !error && (
                    <iframe src={pdfUrl} title="Report Preview" className="w-full h-full absolute inset-0" />
                )}
            </main>
        </div >
    );
}