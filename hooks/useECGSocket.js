"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const LIVE_WINDOW_MS        = 10000;
const RECONNECT_BASE_DELAY  = 1000;
const RECONNECT_MAX_DELAY   = 10000;

export default function useECGSocket() {
  const [socketConnected, setSocketConnected] = useState(false);
  const [connected,       setConnected]       = useState(false);
  const [leadOff,         setLeadOff]         = useState(false);
  const [liveSamples,     setLiveSamples]     = useState([]);
  const [analysisResult,  setAnalysisResult]  = useState(null);
  const [isAnalyzing,     setIsAnalyzing]     = useState(false);
  const [analysisError,   setAnalysisError]   = useState(null);

  const wsRef             = useRef(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimer    = useRef(null);
  const mountedRef        = useRef(true);
  const pendingSamples    = useRef([]);
  const rafRef            = useRef(null);

  const flushSamples = useCallback(() => {
    if (pendingSamples.current.length === 0) { rafRef.current = null; return; }
    const incoming = pendingSamples.current;
    pendingSamples.current = [];
    setLiveSamples(prev => {
      const next = [...prev, ...incoming];
      if (next.length === 0) return next;
      const cutoff = next[next.length - 1].timestamp - LIVE_WINDOW_MS;
      let start = 0;
      while (start < next.length && next[start].timestamp < cutoff) start++;
      return start > 0 ? next.slice(start) : next;
    });
    rafRef.current = null;
  }, []);

  const scheduleFlush = useCallback(() => {
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(flushSamples);
    }
  }, [flushSamples]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    const delay = Math.min(
      RECONNECT_BASE_DELAY * 2 ** reconnectAttempts.current,
      RECONNECT_MAX_DELAY
    );
    reconnectAttempts.current += 1;
    reconnectTimer.current = setTimeout(() => {
      if (mountedRef.current) connect();
    }, delay);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const connect = useCallback(() => {
    if (typeof window === "undefined") return;
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const url = `${protocol}://${window.location.host}/ws/ecg?role=frontend`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) return;
      setSocketConnected(true);
      reconnectAttempts.current = 0;
    };

    ws.onmessage = (event) => {
      if (!mountedRef.current) return;
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }

      switch (msg.type) {
        case "connectionStatus":
          setConnected(msg.connected);
          if (msg.connected) setLeadOff(false);
          break;

        case "leadStatus":
          setLeadOff(msg.status === "lead_off");
          break;

        case "batch":
          if (Array.isArray(msg.samples) && msg.samples.length > 0) {
            setLeadOff(false);
            pendingSamples.current.push(...msg.samples);
            scheduleFlush();
          }
          break;

        case "analysisStarted":
          setIsAnalyzing(true);
          setAnalysisError(null);
          break;

        case "analysisUpdate":
          setIsAnalyzing(false);
          setAnalysisResult(msg.result);
          setAnalysisError(null);
          break;

        case "analysisError":
          setIsAnalyzing(false);
          setAnalysisError(msg.message || "Analysis failed.");
          break;

        default:
          break;
      }
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      setSocketConnected(false);
      scheduleReconnect();
    };

    ws.onerror = () => ws.close();
  }, [scheduleFlush, scheduleReconnect]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [connect]);

  return {
    socketConnected, connected, leadOff,
    liveSamples, analysisResult, isAnalyzing, analysisError,
  };
}