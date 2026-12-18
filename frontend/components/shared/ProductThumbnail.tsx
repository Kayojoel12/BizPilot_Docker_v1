"use client";
import React from "react";
import type { ProductVisualType } from "@/types";

export function ProductThumbnail({
  type,
  customImageUrl,
  alt = "Produit",
  size = "md",
}: {
  type: ProductVisualType;
  customImageUrl?: string;
  alt?: string;
  size?: "sm" | "md" | "lg";
}) {
  const dim = size === "sm" ? "w-6 h-6" : size === "lg" ? "w-10 h-10" : "w-7 h-7";
  const imgDim = "w-full h-full";

  if (customImageUrl && customImageUrl.trim() !== "") {
    return (
      <img
        src={customImageUrl}
        alt={alt}
        className={`${imgDim} object-cover rounded-xl`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  }

  if (type === "laptop") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="7" y="9" width="26" height="17" rx="2" fill="#334155" />
        <rect x="9" y="11" width="22" height="13" rx="1" fill="#38bdf8" />
        <path d="M4 27h32l-2 3H6l-2-3z" fill="#94a3b8" />
      </svg>
    );
  }
  if (type === "phone") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="12" y="5" width="16" height="30" rx="3.5" fill="#1e293b" />
        <rect x="13.5" y="7" width="13" height="26" rx="2.5" fill="#6366f1" />
        <rect x="17" y="8.5" width="6" height="1.5" rx="0.75" fill="#0f172a" />
      </svg>
    );
  }
  if (type === "monitor") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <rect x="5" y="7" width="30" height="20" rx="2.5" fill="#1e293b" />
        <rect x="7.5" y="9.5" width="25" height="15" rx="1" fill="#0ea5e9" />
        <rect x="17" y="27" width="6" height="5" fill="#64748b" />
        <rect x="12" y="32" width="16" height="2.5" rx="1.2" fill="#475569" />
      </svg>
    );
  }
  if (type === "router") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <line x1="12" y1="9" x2="12" y2="21" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="28" y1="9" x2="28" y2="21" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="6" y="21" width="28" height="9" rx="3" fill="#1e293b" />
        <circle cx="12" cy="25.5" r="1.5" fill="#10b981" />
        <circle cx="17" cy="25.5" r="1.5" fill="#38bdf8" />
        <circle cx="22" cy="25.5" r="1.5" fill="#38bdf8" />
      </svg>
    );
  }
  if (type === "headset") {
    return (
      <svg viewBox="0 0 40 40" className={dim}>
        <path d="M10 22V19C10 13.5 14.5 9 20 9C25.5 9 30 13.5 30 19V22" stroke="#334155" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="7" y="20" width="5.5" height="10" rx="2.5" fill="#2563eb" />
        <rect x="27.5" y="20" width="5.5" height="10" rx="2.5" fill="#2563eb" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={dim}>
      <rect x="13" y="8" width="14" height="24" rx="7" fill="#334155" />
      <rect x="19" y="12" width="2" height="5" rx="1" fill="#94a3b8" />
    </svg>
  );
}