"use client";

import { useState, useCallback } from "react";
import useECGSocket from "../hooks/useECGSocket";
import Navbar from "../components/Navbar";
import ECGChart from "../components/ECGChart";
import AnalysisSection from "../components/AnalysisSection";
import AnalysisGallery from "../components/AnalysisGallery";
import PDFPreviewModal from "../components/PDFPreviewModal";
import DownloadReport from "../components/DownloadReport";

export default function HomePage() {
  const {
    socketConnected,
    connected: deviceConnected,
    leadOff,
    liveSamples,
    analysisResult,
    isAnalyzing,
    analysisError,
  } = useECGSocket();

  const [figures, setFigures] = useState([]);
  const [figuresLoading, setFiguresLoading] = useState(false);

  const handleFiguresLoaded = useCallback((newFigures) => {
    setFigures(newFigures);
    setFiguresLoading(false);
  }, []);

  const hasAnalysis = Boolean(analysisResult);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar socketConnected={socketConnected} deviceConnected={deviceConnected} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        <ECGChart
          liveSamples={liveSamples}
          deviceConnected={deviceConnected}
          leadOff={leadOff}
        />

        <AnalysisSection
          analysisResult={analysisResult}
          isAnalyzing={isAnalyzing}
          analysisError={analysisError}
        />

        <AnalysisGallery figures={figures} loading={figuresLoading} />

        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-text-primary mb-3">Report</h2>
          <div className="flex flex-wrap items-center gap-3">
            <PDFPreviewModal
              disabled={!hasAnalysis}
              onFiguresLoaded={handleFiguresLoaded}
            />
            <DownloadReport disabled={!hasAnalysis} />
          </div>
          {!hasAnalysis && (
            <p className="text-xs text-text-secondary mt-2">
              Report generation will be available once the first analysis completes.
            </p>
          )}
        </section>
      </main>

      <footer className="text-center text-xs text-text-secondary py-6">
        ECG Monitor — for wellness insight, not a diagnostic medical device.
      </footer>
    </div>
  );
}