"use client";
import React from "react";
import { CheckCircle2 } from "lucide-react";

export function Toast({ message }: { message: string }) {
  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#07193d] text-white px-4 py-3 rounded-xl shadow-xl border border-blue-400/30">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      <span className="text-xs font-medium">{message}</span>
    </div>
  );
}