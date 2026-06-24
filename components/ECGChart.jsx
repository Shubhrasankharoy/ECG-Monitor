"use client";

import { useEffect, useRef } from "react";
import ConnectionStatus from "./ConnectionStatus";
import { LIVE_WINDOW_SECONDS, SAMPLING_RATE_HZ } from "../lib/constants";

const MIN_VAL = -50;
const MAX_VAL = 150;
const RANGE = MAX_VAL - MIN_VAL;

export default function ECGChart({ liveSamples, deviceConnected, leadOff }) {
  const containerRef = useRef(null);
  const gridRef = useRef(null);
  const waveRef = useRef(null);
  const samplesRef = useRef(liveSamples);
  const animRef = useRef(null);

  useEffect(() => {
    samplesRef.current = liveSamples;
  }, [liveSamples]);

  // Grid canvas — redraws only on mount + resize
  useEffect(() => {
    function drawGrid() {
      const canvas = gridRef.current;
      if (!canvas) return;
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      if (W === 0 || H === 0) return;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, W, H);

      const small = 8, big = 40;

      ctx.strokeStyle = "rgba(255,100,80,0.07)";
      ctx.lineWidth = 0.5;
      for (let x = 0; x < W; x += small) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += small) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      ctx.strokeStyle = "rgba(255,100,80,0.18)";
      ctx.lineWidth = 0.8;
      for (let x = 0; x < W; x += big) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += big) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    }

    drawGrid();
    const ro = new ResizeObserver(drawGrid);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", drawGrid);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", drawGrid);
    };
  }, []);

  // Waveform canvas — rAF draw loop
  useEffect(() => {
    function draw() {
      const canvas = waveRef.current;
      if (!canvas) { animRef.current = requestAnimationFrame(draw); return; }

      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      if (W === 0 || H === 0) { animRef.current = requestAnimationFrame(draw); return; }

      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, W, H);

      const data = samplesRef.current;
      if (!data || data.length < 2) {
        animRef.current = requestAnimationFrame(draw);
        return;
      }

      // Derive total samples from your constants — stays in sync automatically
      const TOTAL_SAMPLES = LIVE_WINDOW_SECONDS * SAMPLING_RATE_HZ;
      const xStep = W / TOTAL_SAMPLES;

      // Right-align: latest sample always at right edge, grows left→right
      const xOffset = (TOTAL_SAMPLES - data.length) * xStep;

      // Auto-scale to actual data range with 15% padding
      const values = data.map(s => s.value);
      const dataMin = Math.min(...values);
      const dataMax = Math.max(...values);
      const dataRange = Math.max(dataMax - dataMin, 1);
      const padding = dataRange * 0.15;
      const scaleMin = dataMin - padding;
      const scaleMax = dataMax + padding;
      const scaleRange = scaleMax - scaleMin;
      const toY = (v) => H - ((v - scaleMin) / scaleRange) * H;

      // Waveform line
      ctx.beginPath();
      ctx.strokeStyle = "#00e87a";
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      for (let i = 0; i < data.length; i++) {
        const x = xOffset + i * xStep;
        const y = toY(data[i].value);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Gradient fill under waveform
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "rgba(0,232,122,0.15)");
      grad.addColorStop(1, "rgba(0,232,122,0)");
      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.moveTo(xOffset, H);
      for (let i = 0; i < data.length; i++) {
        ctx.lineTo(xOffset + i * xStep, toY(data[i].value));
      }
      ctx.lineTo(xOffset + (data.length - 1) * xStep, H);
      ctx.closePath();
      ctx.fill();

      // Leading edge dot
      const last = data[data.length - 1];
      const dotX = xOffset + (data.length - 1) * xStep;
      ctx.beginPath();
      ctx.fillStyle = "#00e87a";
      ctx.arc(dotX, toY(last.value), 3, 0, Math.PI * 2);
      ctx.fill();

      animRef.current = requestAnimationFrame(draw);
    }

    animRef.current = requestAnimationFrame(draw);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const currentValue = liveSamples.length > 0
    ? liveSamples[liveSamples.length - 1].value.toFixed(1)
    : null;

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-sm font-semibold text-text-primary">Live ECG Waveform</h2>
        <ConnectionStatus deviceConnected={deviceConnected} leadOff={leadOff} />
      </div>

      <div
        ref={containerRef}
        className="relative w-full rounded-lg overflow-hidden border border-border"
        style={{ height: "160px", background: "#0a0f1a" }}
      >
        <canvas ref={gridRef} className="absolute inset-0 w-full h-full" />
        <canvas
          ref={waveRef}
          role="img"
          aria-label="Live ECG waveform"
          className="absolute inset-0 w-full h-full"
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 text-xs text-text-secondary">
        <span>
          Current value:{" "}
          <span className="text-text-primary font-mono">
            {currentValue !== null ? currentValue : "—"}
          </span>
        </span>
        <span>
          Sampling frequency:{" "}
          <span className="text-text-primary font-mono">{SAMPLING_RATE_HZ} Hz</span>
        </span>
        <span>
          Window:{" "}
          <span className="text-text-primary font-mono">{LIVE_WINDOW_SECONDS}s</span>
        </span>
      </div>
    </div>
  );
}