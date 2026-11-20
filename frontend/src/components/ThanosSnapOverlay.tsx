"use client";

import React, { useEffect, useRef } from "react";

export type SnapPhase =
  | "vanish-ltr"
  | "reform-ltr"
  | "vanish-rtl"
  | "reform-rtl"
  | null;

interface ThanosSnapOverlayProps {
  phase: SnapPhase;
  seq: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
  vRot: number;
  delay: number;
}

const PARTICLE_COLORS = [
  "#D99B26", // Gauntlet gold
  "#F5C451", // Bright gold ember
  "#10B981", // Nexus emerald spark
  "#5C564E", // Warm ash stone
  "#1C1A17", // Obsidian flake
  "#D9D4CA", // Parchment dust
];

/**
 * Renders an inline SVG turbulence displacement filter (`#nexus-thanos-dust`)
 * and a GPU-friendly 2D canvas of drifting dust particles synchronized with
 * the two-phase vanish -> reform language switch.
 */
export function ThanosSnapOverlay({ phase, seq }: ThanosSnapOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement | null>(null);
  const turbRef = useRef<SVGFETurbulenceElement | null>(null);

  useEffect(() => {
    const dispEl = dispRef.current;
    const turbEl = turbRef.current;
    const canvas = canvasRef.current;

    if (!phase) {
      if (dispEl) dispEl.setAttribute("scale", "0");
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      if (dispEl) dispEl.setAttribute("scale", "0");
      return;
    }

    const isVanish = phase.startsWith("vanish");
    const isLtr = phase.endsWith("ltr");
    const durationMs = isVanish ? 250 : 410;

    if (turbEl) {
      turbEl.setAttribute("seed", String((seq % 97) + 3));
    }

    let rafId = 0;
    const ctx = canvas?.getContext("2d") ?? null;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const width = typeof window !== "undefined" ? window.innerWidth : 1280;
    const height = typeof window !== "undefined" ? window.innerHeight : 800;

    if (canvas && ctx) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Spawn 420 swirling ash/gold/emerald particles swept along direction
    const particles: DustParticle[] = [];
    const dirSign = isLtr ? 1 : -1;

    for (let i = 0; i < 420; i++) {
      const originX = isLtr
        ? (Math.random() * 0.85 + 0.05) * width
        : (Math.random() * 0.85 + 0.1) * width;
      const originY = Math.random() * height;
      const speedMag = 1.6 + Math.random() * 4.8;

      particles.push({
        x: originX,
        y: originY,
        vx: dirSign * (isVanish ? speedMag : -speedMag * 0.72) + (Math.random() - 0.5) * 1.1,
        vy: -0.9 - Math.random() * 2.2,
        size: 1.4 + Math.random() * 3.4,
        alpha: 0.45 + Math.random() * 0.5,
        decay: isVanish ? 0.022 + Math.random() * 0.018 : 0.019 + Math.random() * 0.015,
        color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        delay: isLtr
          ? (originX / Math.max(width, 1)) * 0.35
          : ((width - originX) / Math.max(width, 1)) * 0.35,
      });
    }

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.max(0, Math.min(1, elapsed / durationMs));

      // Update SVG feDisplacementMap turbulence scale
      if (dispEl) {
        const easedScale = isVanish
          ? Math.pow(progress, 1.15) * 52
          : (1 - Math.pow(progress, 0.75)) * 52;
        if (Number.isFinite(easedScale)) {
          dispEl.setAttribute("scale", easedScale.toFixed(1));
        }
      }

      if (ctx && canvas) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (progress < p.delay) continue;

          p.x += p.vx;
          p.y += p.vy;
          p.vy += isVanish ? -0.025 : 0.04;
          p.rotation += p.vRot;
          p.alpha = Math.max(0, p.alpha - p.decay);

          if (p.alpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = p.alpha * (1 - progress * 0.35);
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size * 1.15, p.size * 0.75);
          ctx.restore();
        }
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        if (dispEl) dispEl.setAttribute("scale", "0");
        if (ctx) ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (dispEl) dispEl.setAttribute("scale", "0");
      if (ctx) ctx.clearRect(0, 0, width, height);
    };
  }, [phase, seq]);

  return (
    <>
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      >
        <defs>
          <filter
            id="nexus-thanos-dust"
            x="-12%"
            y="-12%"
            width="124%"
            height="124%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              ref={turbRef}
              type="fractalNoise"
              baseFrequency="0.032 0.045"
              numOctaves={2}
              seed={7}
              result="dustNoise"
            />
            <feDisplacementMap
              ref={dispRef}
              in="SourceGraphic"
              in2="dustNoise"
              scale={0}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {phase && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[75]"
        />
      )}
    </>
  );
}
