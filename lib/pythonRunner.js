/**
 * Spawns python/ecg_processor.py as a subprocess for one analysis run.
 * Sends {samples, timestamps, fs} as JSON over stdin, reads the JSON
 * result back from stdout.
 *
 * Also exposes generateFigures(), which re-invokes Python in a separate
 * "figures mode" using the last analyzed window, for on-demand
 * Preview/Download report generation.
 */

const { spawn } = require("child_process");
const path = require("path");

// On Windows, "python" is typically the right command; on Linux/Railway,
// it's usually "python3". Allow override via env var for deployment.
const PYTHON_BIN = process.env.PYTHON_BIN || (process.platform === "win32" ? "python" : "python3");

const PROCESSOR_SCRIPT = path.join(process.cwd(), "python", "ecg_processor.py");
const FIGURES_SCRIPT = path.join(process.cwd(), "python", "generate_report_assets.py");
const REPORT_GENERATOR_SCRIPT = path.join(process.cwd(), "python", "report_generator.py");

function runPythonJson(scriptPath, payload, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_BIN, [scriptPath]);

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill();
        reject(new Error(`Python process timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    proc.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    proc.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Failed to start Python process: ${err.message}`));
      }
    });

    proc.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        reject(new Error(`Python process exited with code ${code}. stderr: ${stderr}`));
        return;
      }

      try {
        const result = JSON.parse(stdout);
        resolve(result);
      } catch (err) {
        reject(new Error(`Failed to parse Python output as JSON: ${err.message}. stdout: ${stdout.slice(0, 500)}`));
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

/**
 * Runs the main analysis pipeline (metrics/health/wellness — no figures).
 * window: { samples: [...], timestamps: [...], fs: 250 }
 */
async function runAnalysis(window) {
  return runPythonJson(PROCESSOR_SCRIPT, {
    samples: window.samples,
    timestamps: window.timestamps,
    fs: window.fs,
    includeInternal: false,
  });
}

/**
 * Runs the pipeline again WITH internal data + saves figures to disk.
 * Used only when the user clicks Preview/Download — not on the live cycle.
 * Returns { ...fullAnalysisResult, figures: [{name, path}, ...] }
 */
async function runAnalysisWithFigures(window, outputDir) {
  return runPythonJson(
    FIGURES_SCRIPT,
    {
      samples: window.samples,
      timestamps: window.timestamps,
      fs: window.fs,
      outputDir,
    },
    60000 // figures take longer — generous timeout
  );
}

/**
 * Builds a PDF from an already-computed result (with figures attached).
 * result: output of runAnalysisWithFigures()
 * outputPath: where to save the PDF, e.g. "generated/reports/report_123.pdf"
 */
async function buildPdf(result, outputPath) {
  return runPythonJson(
    REPORT_GENERATOR_SCRIPT,
    { result, outputPath },
    30000
  );
}

module.exports = { runAnalysis, runAnalysisWithFigures, buildPdf };