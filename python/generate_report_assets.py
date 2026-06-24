"""
Thin CLI wrapper around ecg_processor.process_ecg() + generate_figures().

Used only by lib/pythonRunner.js's runAnalysisWithFigures(), which is only
triggered when the user clicks Preview or Download — never on the regular
live 10k-sample analysis cycle (that path uses ecg_processor.py's own CLI
entrypoint directly, which skips figure generation for speed).

stdin:  {"samples": [...], "timestamps": [...], "fs": 250, "outputDir": "..."}
stdout: {
    "metrics": {...}, "health_indicators": {...}, "wellness_scores": {...},
    "warnings": [...], "classifications": [...], "analysis_text": {...},
    "timestamp": ..., "sampleCount": ...,
    "figures": [{"name": "...", "path": "..."}, ...]
}
"""

import sys
import json

from ecg_processor import process_ecg, generate_figures


def main():
    raw_input = sys.stdin.read()
    payload = json.loads(raw_input)

    samples = payload["samples"]
    timestamps = payload["timestamps"]
    fs = payload.get("fs", 250.0)
    output_dir = payload.get("outputDir", "generated/figures")

    # includeInternal isn't a process_ecg() param — that flag only matters
    # in ecg_processor.py's own CLI wrapper. Here we always need _internal
    # because generate_figures() depends on it.
    result = process_ecg(samples, timestamps, fs=fs)

    figures = generate_figures(result, output_dir=output_dir)
    result["figures"] = figures

    # Strip the heavy internal arrays before sending back to Node — the
    # figures are already saved to disk as PNGs, we just need their paths
    # plus the same lightweight metrics/health/wellness contract.
    result.pop("_internal", None)
    result.pop("processed_signal", None)

    sys.stdout.write(json.dumps(result))


if __name__ == "__main__":
    main()