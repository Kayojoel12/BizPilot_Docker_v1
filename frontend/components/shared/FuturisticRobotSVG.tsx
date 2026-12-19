"use client";
import React from "react";

export function FuturisticRobotSVG() {
  return (
    <svg viewBox="0 0 180 180" className="w-40 h-40 drop-shadow-[0_10px_25px_rgba(56,189,248,0.45)]" fill="none">
      <defs>
        <linearGradient id="robotBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#dbeafe" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
        <linearGradient id="visorGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="50%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <radialGradient id="glowCyan" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="105" cy="95" r="72" fill="url(#glowCyan)" />
      <ellipse cx="105" cy="164" rx="58" ry="12" fill="#1d4ed8" opacity="0.7" />
      <ellipse cx="105" cy="161" rx="46" ry="8" fill="#60a5fa" opacity="0.5" />
      <line x1="105" y1="22" x2="105" y2="38" stroke="#93c5fd" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="105" cy="19" r="5" fill="#38bdf8" />
      <circle cx="105" cy="19" r="2.5" fill="#ffffff" />
      <rect x="62" y="56" width="8" height="20" rx="4" fill="#3b82f6" />
      <rect x="140" y="56" width="8" height="20" rx="4" fill="#3b82f6" />
      <rect x="68" y="36" width="74" height="54" rx="26" fill="url(#robotBody)" />
      <rect x="76" y="47" width="58" height="32" rx="15" fill="url(#visorGrad)" />
      <circle cx="92" cy="63" r="6" fill="#38bdf8" />
      <circle cx="90" cy="61" r="2" fill="#ffffff" />
      <circle cx="118" cy="63" r="6" fill="#38bdf8" />
      <circle cx="116" cy="61" r="2" fill="#ffffff" />
      <path d="M 99 70 Q 105 74 111 70" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M 76 96 C 76 90, 134 90, 134 96 L 128 142 C 127 148, 83 148, 82 142 Z" fill="url(#robotBody)" />
      <circle cx="105" cy="114" r="9" fill="#1e40af" />
      <circle cx="105" cy="114" r="5" fill="#38bdf8" />
      <path d="M 74 102 C 58 106, 54 122, 68 130" stroke="url(#robotBody)" strokeWidth="11" strokeLinecap="round" />
      <path d="M 136 102 C 152 106, 152 122, 138 130" stroke="url(#robotBody)" strokeWidth="11" strokeLinecap="round" />
      <path d="M 55 122 L 96 122 L 102 144 L 61 144 Z" fill="#e2e8f0" />
      <path d="M 61 144 L 116 144 L 112 149 L 57 149 Z" fill="#94a3b8" />
      <circle cx="78" cy="133" r="3" fill="#3b82f6" />
    </svg>
  );
}