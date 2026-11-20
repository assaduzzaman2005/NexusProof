"use client";

import React from "react";
import type { Language } from "@/lib/i18n";

interface CountryFlagProps {
  code: Language | string;
  className?: string;
}

export function CountryFlag({ code, className = "h-3.5 w-5 rounded-xs shadow-xs" }: CountryFlagProps) {
  const norm = (code || "").toLowerCase();

  switch (norm) {
    case "bn":
    case "bd":
      // Bangladesh Flag: Bottle green field with offset red circle
      return (
        <svg
          viewBox="0 0 100 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Bangladesh Flag"
        >
          <rect width="100" height="60" fill="#006A4E" />
          <circle cx="45" cy="30" r="20" fill="#F42A41" />
        </svg>
      );

    case "en":
    case "gb":
    case "uk":
      // United Kingdom (Union Jack) Flag
      return (
        <svg
          viewBox="0 0 60 36"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="United Kingdom Flag"
        >
          <clipPath id="gb-clip">
            <rect width="60" height="36" />
          </clipPath>
          <g clipPath="url(#gb-clip)">
            <rect width="60" height="36" fill="#012169" />
            {/* White diagonals */}
            <path d="M0 0 L60 36 M60 0 L0 36" stroke="#FFFFFF" strokeWidth="6" />
            {/* Red diagonals */}
            <path d="M0 0 L30 18 M60 0 L30 18 M60 36 L30 18 M0 36 L30 18" stroke="#C8102E" strokeWidth="2.4" />
            {/* White cross */}
            <path d="M30 0 v36 M0 18 h60" stroke="#FFFFFF" strokeWidth="10" />
            {/* Red cross */}
            <path d="M30 0 v36 M0 18 h60" stroke="#C8102E" strokeWidth="6" />
          </g>
        </svg>
      );

    case "ar":
    case "sa":
      // Saudi Arabia Flag: Green field with white Arabic script & sword symbol
      return (
        <svg
          viewBox="0 0 100 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Saudi Arabia Flag"
        >
          <rect width="100" height="60" fill="#006C35" />
          {/* Stylized Arabic Calligraphy & Sword Representation */}
          <g fill="#FFFFFF">
            <path d="M22 22 h56 c1 0 1 2 0 2 h-56 c-1 0 -1 -2 0 -2 z" />
            <path d="M28 16 h44 c1 0 1 2 0 2 h-44 c-1 0 -1 -2 0 -2 z" />
            <circle cx="34" cy="19" r="1.5" />
            <circle cx="50" cy="19" r="1.5" />
            <circle cx="66" cy="19" r="1.5" />
            {/* Sword */}
            <path d="M22 36 h52 l4 2 l-4 2 h-52 l-2 -2 z" />
            <path d="M26 33 v10 h2 v-10 z" />
          </g>
        </svg>
      );

    case "es":
      // Spain Flag: Red, Yellow (double height), Red stripes with crest
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Spain Flag"
        >
          <rect width="90" height="15" fill="#AA151B" />
          <rect y="15" width="90" height="30" fill="#F1BF00" />
          <rect y="45" width="90" height="15" fill="#AA151B" />
          {/* Spanish Emblem */}
          <g transform="translate(24, 20)">
            <rect width="8" height="12" rx="2" fill="#AA151B" />
            <rect x="2" y="2" width="4" height="8" rx="1" fill="#F1BF00" />
            <circle cx="4" cy="-2" r="2.5" fill="#C68B1C" />
          </g>
        </svg>
      );

    case "fr":
      // France Flag: Blue, White, Red vertical tricolor
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="France Flag"
        >
          <rect width="30" height="60" fill="#002654" />
          <rect x="30" width="30" height="60" fill="#FFFFFF" />
          <rect x="60" width="30" height="60" fill="#ED2939" />
        </svg>
      );

    case "de":
      // Germany Flag: Black, Red, Gold horizontal tricolor
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Germany Flag"
        >
          <rect width="90" height="20" fill="#000000" />
          <rect y="20" width="90" height="20" fill="#DD0000" />
          <rect y="40" width="90" height="20" fill="#FFCE00" />
        </svg>
      );

    case "hi":
    case "in":
      // India Flag: Saffron, White, Green with navy Ashoka Chakra
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="India Flag"
        >
          <rect width="90" height="20" fill="#FF9933" />
          <rect y="20" width="90" height="20" fill="#FFFFFF" />
          <rect y="40" width="90" height="20" fill="#138808" />
          {/* Ashoka Chakra */}
          <circle cx="45" cy="30" r="7" fill="none" stroke="#000080" strokeWidth="1.2" />
          <circle cx="45" cy="30" r="2" fill="#000080" />
          {/* Spokes */}
          <g stroke="#000080" strokeWidth="0.7">
            <line x1="45" y1="23" x2="45" y2="37" />
            <line x1="38" y1="30" x2="52" y2="30" />
            <line x1="40" y1="25" x2="50" y2="35" />
            <line x1="40" y1="35" x2="50" y2="25" />
          </g>
        </svg>
      );

    case "zh":
    case "cn":
      // China Flag: Red field with large yellow star and 4 small stars
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="China Flag"
        >
          <rect width="90" height="60" fill="#EE1C25" />
          {/* Big Star */}
          <polygon
            points="15,6 18,15 27,15 20,20 23,29 15,23 7,29 10,20 3,15 12,15"
            fill="#FFFF00"
          />
          {/* 4 Small Stars */}
          <circle cx="30" cy="8" r="2.2" fill="#FFFF00" />
          <circle cx="35" cy="14" r="2.2" fill="#FFFF00" />
          <circle cx="35" cy="22" r="2.2" fill="#FFFF00" />
          <circle cx="30" cy="28" r="2.2" fill="#FFFF00" />
        </svg>
      );

    case "ja":
    case "jp":
      // Japan Flag: White field with crimson red disc
      return (
        <svg
          viewBox="0 0 90 60"
          className={className}
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Japan Flag"
        >
          <rect width="90" height="60" fill="#FFFFFF" />
          <circle cx="45" cy="30" r="18" fill="#BC002D" />
        </svg>
      );

    default:
      return (
        <div
          className={`${className} bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[9px]`}
        >
          {norm.slice(0, 2).toUpperCase()}
        </div>
      );
  }
}
