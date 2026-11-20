"use client";

import React from "react";
import { motion, type Transition, type Variants } from "framer-motion";
import { X } from "lucide-react";

export const springSnappy: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 30,
};

export const springElastic: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 22,
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: "easeOut" },
  },
};

interface AnimatedIconProps {
  children: React.ReactNode;
  variant?: "lift" | "nudge" | "spin" | "pulse";
  ambient?: "none" | "float" | "pulse" | "orbit";
  className?: string;
}

export function AnimatedIcon({
  children,
  variant = "lift",
  ambient = "none",
  className = "inline-flex items-center justify-center shrink-0",
}: AnimatedIconProps) {
  const hoverAnim =
    variant === "nudge"
      ? { x: 3.5 }
      : variant === "spin"
      ? { rotate: 24, scale: 1.05 }
      : variant === "pulse"
      ? { scale: 1.15 }
      : { y: -2, scale: 1.08 };

  const ambientAnim =
    ambient === "float"
      ? { y: [0, -3.5, 0] }
      : ambient === "pulse"
      ? { scale: [1, 1.09, 1], opacity: [0.92, 1, 0.92] }
      : ambient === "orbit"
      ? { rotate: [0, 8, -8, 0], scale: [1, 1.06, 1] }
      : undefined;

  const ambientTransition: Transition | undefined =
    ambient !== "none"
      ? {
          duration: ambient === "orbit" ? 3.2 : 2.6,
          repeat: Infinity,
          ease: "easeInOut",
        }
      : undefined;

  return (
    <motion.span
      whileHover={hoverAnim}
      whileTap={{ scale: 0.92 }}
      transition={springElastic}
      className={className}
    >
      {ambient !== "none" ? (
        <motion.span
          animate={ambientAnim}
          transition={ambientTransition}
          className="inline-flex items-center justify-center"
        >
          {children}
        </motion.span>
      ) : (
        children
      )}
    </motion.span>
  );
}

interface CloseIconButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
  label?: string;
  className?: string;
}

export function CloseIconButton({
  onClick,
  ariaLabel = "Close or clear",
  label,
  className = "",
}: CloseIconButtonProps) {
  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      whileHover={{ scale: 1.05, backgroundColor: "rgba(185, 28, 28, 0.08)" }}
      whileTap={{ scale: 0.92 }}
      transition={springElastic}
      onClick={onClick}
      className={`group inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C564E] hover:border-[#FCA5A5] hover:text-[#B91C1C] transition-colors cursor-pointer ${className}`}
    >
      <motion.span className="inline-flex transition-transform duration-200 group-hover:rotate-90">
        <X className="h-3.5 w-3.5" />
      </motion.span>
      {label && <span>{label}</span>}
    </motion.button>
  );
}
