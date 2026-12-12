"use client";

import React, { useEffect, useRef } from "react";

/**
 * ForensicNetworkCanvas
 * A quiet, continuously looping "video" of what the platform does:
 *   1. records stream between linked entities (colour = source registry),
 *   2. a verification sweep passes across the network,
 *   3. every few seconds a closed payment loop is traced and flagged.
 * Purely decorative: pointer-events none, paused off-screen / in background
 * tabs, and rendered as a single still frame for reduced-motion users.
 */

const SPECTRUM = ["#2b59e8", "#6d4ae0", "#0f9d8f", "#0ea66b", "#d9961a", "#d4344a"];
const ALERT = "#ff4d63";

interface Node {
  nx: number;
  ny: number;
  phase: number;
  color: number;
  size: number;
}

interface Edge {
  a: number;
  b: number;
}

interface Packet {
  edge: number;
  fromA: boolean;
  p: number;
  speed: number;
  color: string;
}

interface Scene {
  nodes: Node[];
  edges: Edge[];
  adj: number[][];
  quads: number[][];
  cols: number;
  rows: number;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildScene(width: number, height: number): Scene {
  const rand = mulberry32(20261128);
  const cols = Math.max(6, Math.min(16, Math.round(width / 104)));
  const rows = Math.max(4, Math.min(9, Math.round(height / 104)));
  const nodes: Node[] = [];
  const idx = (i: number, j: number) => j * cols + i;

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const jx = (rand() - 0.5) * 0.55;
      const jy = (rand() - 0.5) * 0.55;
      nodes.push({
        nx: (i + 0.5 + jx) / cols,
        ny: (j + 0.5 + jy) / rows,
        phase: rand() * Math.PI * 2,
        color: Math.floor(rand() * SPECTRUM.length),
        size: 1.5 + rand() * 1.5,
      });
    }
  }

  const edges: Edge[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (i + 1 < cols) edges.push({ a: idx(i, j), b: idx(i + 1, j) });
      if (j + 1 < rows) edges.push({ a: idx(i, j), b: idx(i, j + 1) });
      if (i + 1 < cols && j + 1 < rows && rand() < 0.28) {
        edges.push({ a: idx(i, j), b: idx(i + 1, j + 1) });
      }
    }
  }

  const adj: number[][] = nodes.map(() => []);
  edges.forEach((e, k) => {
    adj[e.a].push(k);
    adj[e.b].push(k);
  });

  const quads: number[][] = [];
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      quads.push([idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)]);
    }
  }

  return { nodes, edges, adj, quads, cols, rows };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const ForensicNetworkCanvas = React.memo(function ForensicNetworkCanvas({
  className = "",
  paused = false,
}: {
  className?: string;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = mulberry32(77);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let scene: Scene = buildScene(1200, 600);
    let packets: Packet[] = [];
    let raf = 0;
    let running = false;
    let visible = true;
    let last = 0;
    let clock = 0;

    // loop-detection event state
    const EVENT_LEN = 5200;
    const EVENT_PERIOD = 10400;
    let eventQuad: number[] | null = null;
    let eventStart = 2600;

    function pickQuad() {
      const q = scene.quads;
      // prefer the right-hand side so the headline stays calm
      for (let tries = 0; tries < 12; tries++) {
        const cand = q[Math.floor(rand() * q.length)];
        const cx = cand.reduce((s, n) => s + scene.nodes[n].nx, 0) / cand.length;
        if (width < 760 || cx > 0.5) return cand;
      }
      return q[Math.floor(rand() * q.length)];
    }

    function seedPackets() {
      const count = Math.round(Math.min(34, (width * height) / 26000));
      packets = [];
      for (let i = 0; i < count; i++) {
        const edge = Math.floor(rand() * scene.edges.length);
        packets.push({
          edge,
          fromA: rand() > 0.5,
          p: rand(),
          speed: 70 + rand() * 80,
          color: SPECTRUM[scene.nodes[scene.edges[edge].a].color],
        });
      }
    }

    function resize() {
      const rect = parent!.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      scene = buildScene(width, height);
      seedPackets();
      eventQuad = null;
      if (reduceMotion) {
        eventQuad = pickQuad();
        eventStart = 1600;
        draw(4200);
      }
    }

    function pos(i: number, t: number): [number, number] {
      const n = scene.nodes[i];
      const amp = reduceMotion ? 0 : 3.2;
      return [
        n.nx * width + Math.sin(t * 0.00038 + n.phase) * amp,
        n.ny * height + Math.cos(t * 0.00031 + n.phase * 1.3) * amp,
      ];
    }

    function draw(t: number) {
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);

      const sweepX = (((t / 9000) % 1.35) - 0.2) * width;
      const sweepW = Math.max(140, width * 0.14);

      // --- edges (one batched path) ---
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = "rgba(147, 183, 255, 0.11)";
      ctx!.beginPath();
      for (const e of scene.edges) {
        const [ax, ay] = pos(e.a, t);
        const [bx, by] = pos(e.b, t);
        ctx!.moveTo(ax, ay);
        ctx!.lineTo(bx, by);
      }
      ctx!.stroke();

      // --- verification sweep ---
      const grad = ctx!.createLinearGradient(sweepX - sweepW, 0, sweepX + sweepW, 0);
      grad.addColorStop(0, "rgba(125, 211, 252, 0)");
      grad.addColorStop(0.5, "rgba(125, 211, 252, 0.085)");
      grad.addColorStop(1, "rgba(125, 211, 252, 0)");
      ctx!.fillStyle = grad;
      ctx!.fillRect(sweepX - sweepW, 0, sweepW * 2, height);

      // --- nodes ---
      for (let i = 0; i < scene.nodes.length; i++) {
        const n = scene.nodes[i];
        const [x, y] = pos(i, t);
        const near = clamp01(1 - Math.abs(x - sweepX) / sweepW);
        const alpha = 0.34 + near * 0.5;
        ctx!.globalAlpha = alpha;
        ctx!.fillStyle = SPECTRUM[n.color];
        ctx!.beginPath();
        ctx!.arc(x, y, n.size + near * 1.1, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;

      // --- data packets ---
      for (const k of packets) {
        const e = scene.edges[k.edge];
        const from = k.fromA ? e.a : e.b;
        const to = k.fromA ? e.b : e.a;
        const [fx, fy] = pos(from, t);
        const [tx, ty] = pos(to, t);
        const px = fx + (tx - fx) * k.p;
        const py = fy + (ty - fy) * k.p;
        const tail = Math.max(0, k.p - 0.22);
        const qx = fx + (tx - fx) * tail;
        const qy = fy + (ty - fy) * tail;
        const tg = ctx!.createLinearGradient(qx, qy, px, py);
        tg.addColorStop(0, "rgba(255,255,255,0)");
        tg.addColorStop(1, k.color);
        ctx!.strokeStyle = tg;
        ctx!.lineWidth = 1.8;
        ctx!.beginPath();
        ctx!.moveTo(qx, qy);
        ctx!.lineTo(px, py);
        ctx!.stroke();
        ctx!.fillStyle = "#ffffff";
        ctx!.globalAlpha = 0.9;
        ctx!.beginPath();
        ctx!.arc(px, py, 1.7, 0, Math.PI * 2);
        ctx!.fill();
        ctx!.globalAlpha = 1;
      }

      // --- closed-loop detection ---
      if (eventQuad) {
        const tt = t - eventStart;
        if (tt >= 0 && tt <= EVENT_LEN) {
          const fade = tt > 3300 ? 1 - (tt - 3300) / (EVENT_LEN - 3300) : 1;
          const pts = eventQuad.map((n) => pos(n, t));
          const trace = clamp01(tt / 1500) * 4;

          ctx!.save();
          ctx!.globalAlpha = fade;

          if (tt > 1500) {
            ctx!.fillStyle = "rgba(255, 77, 99, 0.09)";
            ctx!.beginPath();
            pts.forEach(([x, y], i) => (i === 0 ? ctx!.moveTo(x, y) : ctx!.lineTo(x, y)));
            ctx!.closePath();
            ctx!.fill();
          }

          ctx!.strokeStyle = ALERT;
          ctx!.lineWidth = 2.2;
          ctx!.lineCap = "round";
          ctx!.shadowColor = ALERT;
          ctx!.shadowBlur = 14;
          for (let s = 0; s < 4; s++) {
            const frac = clamp01(trace - s);
            if (frac <= 0) break;
            const [ax, ay] = pts[s];
            const [bx, by] = pts[(s + 1) % 4];
            ctx!.beginPath();
            ctx!.moveTo(ax, ay);
            ctx!.lineTo(ax + (bx - ax) * frac, ay + (by - ay) * frac);
            ctx!.stroke();
          }
          ctx!.shadowBlur = 0;

          pts.forEach(([x, y], i) => {
            const reached = trace >= i;
            if (!reached) return;
            ctx!.fillStyle = ALERT;
            ctx!.beginPath();
            ctx!.arc(x, y, 3.8, 0, Math.PI * 2);
            ctx!.fill();
            if (tt > 1500) {
              const prog = clamp01((tt - 1500 - i * 120) / 1800);
              if (prog > 0 && prog < 1) {
                ctx!.strokeStyle = `rgba(255, 77, 99, ${0.6 * (1 - prog)})`;
                ctx!.lineWidth = 1.4;
                ctx!.beginPath();
                ctx!.arc(x, y, 5 + prog * 26, 0, Math.PI * 2);
                ctx!.stroke();
              }
            }
          });
          ctx!.restore();
        }
      }
    }

    function step(now: number) {
      if (!running) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      clock += dt;

      // advance packets
      for (const k of packets) {
        const e = scene.edges[k.edge];
        const [ax, ay] = pos(e.a, clock);
        const [bx, by] = pos(e.b, clock);
        const len = Math.max(30, Math.hypot(bx - ax, by - ay));
        k.p += (k.speed * dt) / 1000 / len;
        if (k.p >= 1) {
          const arrived = k.fromA ? e.b : e.a;
          const options = scene.adj[arrived];
          const next = options[Math.floor(rand() * options.length)];
          const ne = scene.edges[next];
          k.edge = next;
          k.fromA = ne.a === arrived;
          k.p = 0;
          k.color = SPECTRUM[scene.nodes[arrived].color];
        }
      }

      // schedule loop-detection events
      if (!eventQuad && clock >= eventStart) {
        eventQuad = pickQuad();
      } else if (eventQuad && clock > eventStart + EVENT_LEN) {
        eventQuad = null;
        eventStart += EVENT_PERIOD;
      }

      draw(clock);
      raf = window.requestAnimationFrame(step);
    }

    function start() {
      if (reduceMotion || running || !visible || document.hidden || pausedRef.current) return;
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(step);
    }

    function stop() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    }

    resize();
    start();

    const pauseCheck = window.setInterval(() => {
      if (pausedRef.current && running) stop();
      else if (!pausedRef.current && !running) start();
    }, 350);

    const ro = new ResizeObserver(() => resize());
    ro.observe(parent);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      },
      { threshold: 0.01 }
    );
    io.observe(parent);

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      window.clearInterval(pauseCheck);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
});
