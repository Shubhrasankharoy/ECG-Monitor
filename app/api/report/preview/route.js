import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

let cachedPdfPath = null;
let cachedForResultTimestamp = null;

export async function GET() {
  // Dynamic require so CJS modules share the same global state instance
  const { state } = require("../../../../lib/ecgState");
  const { runAnalysisWithFigures, buildPdf } = require("../../../../lib/pythonRunner");

  if (!state.lastAnalyzedWindow || !state.lastResult) {
    return NextResponse.json(
      { error: "No analysis completed yet. Waiting for 10,000 samples." },
      { status: 404 }
    );
  }

  const currentTimestamp = state.lastResult.timestamp;

  try {
    if (
      cachedPdfPath &&
      cachedForResultTimestamp === currentTimestamp &&
      fs.existsSync(cachedPdfPath)
    ) {
      const buffer = fs.readFileSync(cachedPdfPath);
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": "inline; filename=ecg_report.pdf",
        },
      });
    }

    const figuresDir = path.join(process.cwd(), "generated", "figures");
    const reportsDir = path.join(process.cwd(), "generated", "reports");
    fs.mkdirSync(reportsDir, { recursive: true });
    const outputPath = path.join(reportsDir, `report_${currentTimestamp}.pdf`);

    const resultWithFigures = await runAnalysisWithFigures(
      state.lastAnalyzedWindow,
      figuresDir
    );
    const { path: pdfPath } = await buildPdf(resultWithFigures, outputPath);

    cachedPdfPath = pdfPath;
    cachedForResultTimestamp = currentTimestamp;

    const buffer = fs.readFileSync(pdfPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline; filename=ecg_report.pdf",
      },
    });
  } catch (err) {
    console.error("Preview generation failed:", err);
    return NextResponse.json(
      { error: `Failed to generate report preview: ${err.message}` },
      { status: 500 }
    );
  }
}