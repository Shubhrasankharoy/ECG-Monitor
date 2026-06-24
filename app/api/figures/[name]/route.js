import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// Serves a generated figure PNG by its file path (passed as a query param,
// since figure filenames are timestamped at generation time). Restricts
// reads to the generated/figures directory only, to prevent path traversal.

const FIGURES_DIR = path.join(process.cwd(), "generated", "figures");

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const requestedPath = searchParams.get("path");

  if (!requestedPath) {
    return NextResponse.json({ error: "Missing path" }, { status: 400 });
  }

  const resolved = path.resolve(requestedPath);
  const resolvedDir = path.resolve(FIGURES_DIR);

  if (!resolved.startsWith(resolvedDir)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 403 });
  }

  if (!fs.existsSync(resolved)) {
    return NextResponse.json({ error: "Figure not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(resolved);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}