"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from "framer-motion";

/* ----------------------------------------------------------------------------
   AmbientBackground — drifting colour fields + faint engineering grid.
   Rendered once, fixed behind the whole app. Purely decorative.
   -------------------------------------------------------------------------- */
export const AmbientBackground = React.memo(function AmbientBackground() {
  return (
    <div className="ambient-root no-print" aria-hidden="true">
      <div className="ambient-grid" />
      <div className="aurora-orb aurora-a" />
      <div className="aurora-orb aurora-b" />
      <div className="aurora-orb aurora-c" />
      <div className="aurora-orb aurora-d" />
    </div>
  );
});

/* ----------------------------------------------------------------------------
   SpotlightTracker — one pointer listener that feeds --mx/--my to whichever
   card is under the cursor, powering the soft spotlight on every surface.
   -------------------------------------------------------------------------- */
const SPOT_SELECTOR =
  ".card-executive, .card-gradient-emerald, .card-gradient-amber, .card-gradient-crimson, .card-gradient-slate, [data-spot]";

export const SpotlightTracker = React.memo(function SpotlightTracker() {
  useEffect(() => {
    let raf = 0;
    let lastEvent: PointerEvent | null = null;

    const flush = () => {
      raf = 0;
      const e = lastEvent;
      if (!e) return;
      const target = e.target as Element | null;
      const host = target?.closest?.(SPOT_SELECTOR) as HTMLElement | null;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      host.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      host.style.setProperty("--my", `${e.clientY - rect.top}px`);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      lastEvent = e;
      if (!raf) raf = window.requestAnimationFrame(flush);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return null;
});

/* ----------------------------------------------------------------------------
   ScrollProgress — thin spectrum progress bar pinned under the header.
   -------------------------------------------------------------------------- */
export function ScrollProgress({ className = "" }: { className?: string }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className={`h-[3px] w-full spectrum-line ${className}`}
    />
  );
}

/* ----------------------------------------------------------------------------
   Reveal — scroll-triggered entrance with a slight 3D tip-forward.
   Wrap any section; it animates once when it enters the viewport.
   -------------------------------------------------------------------------- */
interface RevealProps extends Omit<HTMLMotionProps<"div">, "initial" | "animate" | "whileInView"> {
  delay?: number;
  y?: number;
  tilt?: number;
  amount?: number;
  once?: boolean;
}

export function Reveal({
  children,
  delay = 0,
  y = 30,
  tilt = 5,
  amount = "some" as const,
  once = true,
  className,
  style,
  ...rest
}: Omit<RevealProps, "amount"> & { amount?: number | "some" | "all" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y, rotateX: tilt, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      viewport={{ once, amount, margin: "0px 0px 80px 0px" }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformPerspective: 1200, transformOrigin: "50% 0%", ...style }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/* Staggered list helpers — use RevealList + RevealItem together. */
export function RevealList({
  children,
  className,
  stagger = 0.06,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1, margin: "0px 0px -5% 0px" }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  y = 22,
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y, scale: 0.98 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ----------------------------------------------------------------------------
   Tilt3D — pointer-driven perspective tilt with a travelling glare.
   Disabled for touch pointers and reduced-motion users.
   -------------------------------------------------------------------------- */
interface Tilt3DProps {
  children: React.ReactNode;
  className?: string;
  max?: number;
  lift?: number;
  glare?: boolean;
}

export function Tilt3D({ children, className = "", max = 7, lift = 6, glare = true }: Tilt3DProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 220, damping: 20, mass: 0.4 });
  const sy = useSpring(py, { stiffness: 220, damping: 20, mass: 0.4 });
  const rotateY = useTransform(sx, [0, 1], [-max, max]);
  const rotateX = useTransform(sy, [0, 1], [max, -max]);
  const z = useMotionValue(0);
  const sz = useSpring(z, { stiffness: 260, damping: 24 });
  const glareBg = useTransform(
    [sx, sy],
    ([x, y]: number[]) =>
      `radial-gradient(240px circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.55), rgba(255,255,255,0) 60%)`
  );

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType === "touch" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  }

  function onEnter(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType === "touch") return;
    z.set(lift);
  }

  function onLeave() {
    px.set(0.5);
    py.set(0.5);
    z.set(0);
  }

  if (reduce) {
    return <div className={`tilt-host ${className}`}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      style={{
        rotateX,
        rotateY,
        z: sz,
        transformPerspective: 900,
        transformStyle: "preserve-3d",
      }}
      className={`tilt-host relative ${className}`}
    >
      {children}
      {glare && (
        <motion.div
          aria-hidden="true"
          style={{ background: glareBg }}
          className="tilt-glare pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-soft-light"
        />
      )}
    </motion.div>
  );
}

/* ----------------------------------------------------------------------------
   CountUp — animated number that eases to its target when scrolled into view.
   -------------------------------------------------------------------------- */
export function CountUp({
  value,
  duration = 1.4,
  format,
  className,
}: {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      const id = window.setTimeout(() => setDisplay(value), 0);
      return () => window.clearTimeout(id);
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(v),
    });
    return () => controls.stop();
  }, [inView, value, duration, reduce]);

  const shown = inView ? display : 0;
  return (
    <span ref={ref} className={className}>
      {format ? format(shown) : Math.round(shown).toLocaleString()}
    </span>
  );
}
