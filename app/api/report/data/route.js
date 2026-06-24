import { NextResponse } from "next/server";
import path from "path";

let cachedData = null;
let cachedForTimestamp = null;

export async function GET() {
  const { state } = require("../../../../lib/ecgState");
  const { runAnalysisWithFigures } = require("../../../../lib/pythonRunner");

  if (!state.lastAnalyzedWindow || !state.lastResult) {
    return NextResponse.json(
      { error: "No analysis completed yet. Waiting for 10,000 samples." },
      { status: 404 }
    );
  }

  const currentTimestamp = state.lastResult.timestamp;

  if (cachedData && cachedForTimestamp === currentTimestamp) {
    return NextResponse.json(cachedData);
  }

  try {
    const figuresDir = path.join(process.cwd(), "generated", "figures");
    const resultWithFigures = await runAnalysisWithFigures(
      state.lastAnalyzedWindow,
      figuresDir
    );

    cachedData = resultWithFigures;
    cachedForTimestamp = currentTimestamp;

    return NextResponse.json(resultWithFigures);
  } catch (err) {
    console.error("Report data generation failed:", err);
    return NextResponse.json(
      { error: `Failed to generate report data: ${err.message}` },
      { status: 500 }
    );
  }
}