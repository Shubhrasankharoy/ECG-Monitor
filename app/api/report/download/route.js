import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

export async function GET() {
  const { state } = require("../../../../lib/ecgState");
  const { runAnalysisWithFigures, buildPdf } = require("../../../../lib/pythonRunner");

  if (!state.lastAnalyzedWindow || !state.lastResult) {
    return NextResponse.json(
      { error: "No analysis completed yet. Waiting for 10,000 samples." },
      { status: 404 }
    );
  }

  try {
    const currentTimestamp = state.lastResult.timestamp;
    const figuresDir = path.join(process.cwd(), "generated", "figures");
    const reportsDir = path.join(process.cwd(), "generated", "reports");
    fs.mkdirSync(reportsDir, { recursive: true });
    const outputPath = path.join(reportsDir, `report_${currentTimestamp}.pdf`);

    let pdfPath = outputPath;
    if (!fs.existsSync(outputPath)) {
      const resultWithFigures = await runAnalysisWithFigures(
        state.lastAnalyzedWindow,
        figuresDir
      );
      const built = await buildPdf(resultWithFigures, outputPath);
      pdfPath = built.path;
    }

    const buffer = fs.readFileSync(pdfPath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=ecg_report_${currentTimestamp}.pdf`,
      },
    });
  } catch (err) {
    console.error("Download generation failed:", err);
    return NextResponse.json(
      { error: `Failed to generate report for download: ${err.message}` },
      { status: 500 }
    );
  }
}