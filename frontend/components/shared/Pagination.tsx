
"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

interface PaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
}

export function Pagination({
  page,
  totalPages,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 25, 50, 100],
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);

  const [gotoPage, setGotoPage] = useState(String(safePage));

  useEffect(() => {
    setGotoPage(String(safePage));
  }, [safePage]);

  const start =
    totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;

  const end = Math.min(safePage * pageSize, totalItems);

  const handleGoto = () => {
    const value = Number.parseInt(gotoPage, 10);

    if (
      Number.isInteger(value) &&
      value >= 1 &&
      value <= safeTotalPages
    ) {
      onPageChange(value);
    } else {
      setGotoPage(String(safePage));
    }
  };

  const getPageNumbers = (): (number | "...")[] => {
    if (safeTotalPages <= 7) {
      return Array.from(
        { length: safeTotalPages },
        (_, index) => index + 1
      );
    }

    if (safePage <= 3) {
      return [1, 2, 3, 4, "...", safeTotalPages];
    }

    if (safePage >= safeTotalPages - 2) {
      return [
        1,
        "...",
        safeTotalPages - 3,
        safeTotalPages - 2,
        safeTotalPages - 1,
        safeTotalPages,
      ];
    }

    return [
      1,
      "...",
      safePage - 1,
      safePage,
      safePage + 1,
      "...",
      safeTotalPages,
    ];
  };

  const buttonBase =
    "h-9 min-w-9 px-2 rounded-xl flex items-center justify-center text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed";

  const active =
    "bg-[#1d63ed] text-white shadow-sm shadow-blue-500/20";

  const inactive =
    "bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:border-blue-200 hover:text-[#1d63ed]";

  const disabled =
    "bg-slate-50 border border-slate-100 text-slate-300";

  return (
    <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col gap-4">

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium">Lignes par page</span>

          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-none focus:border-[#1d63ed] focus:ring-2 focus:ring-blue-100"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>

          <span className="px-3 py-2 rounded-xl bg-blue-50 text-[#1d63ed] font-semibold">
            {start}–{end} sur {totalItems}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">

          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={safePage === 1}
            className={`${buttonBase} ${safePage === 1 ? disabled : inactive}`}
            title="Première page"
            aria-label="Première page"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage === 1}
            className={`${buttonBase} ${safePage === 1 ? disabled : inactive}`}
            title="Page précédente"
            aria-label="Page précédente"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {getPageNumbers().map((number, index) => {
            if (number === "...") {
              return (
                <span
                  key={`ellipsis-${index}`}
                  className="w-7 text-center text-slate-400"
                >
                  …
                </span>
              );
            }

            return (
              <button
                key={number}
                type="button"
                onClick={() => onPageChange(number)}
                aria-current={safePage === number ? "page" : undefined}
                className={`${buttonBase} ${
                  safePage === number ? active : inactive
                }`}
              >
                {number}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage === safeTotalPages}
            className={`${buttonBase} ${
              safePage === safeTotalPages ? disabled : inactive
            }`}
            title="Page suivante"
            aria-label="Page suivante"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onPageChange(safeTotalPages)}
            disabled={safePage === safeTotalPages}
            className={`${buttonBase} ${
              safePage === safeTotalPages ? disabled : inactive
            }`}
            title="Dernière page"
            aria-label="Dernière page"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-slate-500">
        <label htmlFor="pagination-goto" className="font-medium">
          Aller à la page
        </label>

        <input
          id="pagination-goto"
          type="text"
          inputMode="numeric"
          value={gotoPage}
          onChange={(e) =>
            setGotoPage(e.target.value.replace(/\D/g, ""))
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleGoto();
            }
          }}
          onBlur={handleGoto}
          className="w-14 h-9 rounded-xl border border-slate-200 bg-white text-center text-xs font-semibold text-slate-700 outline-none focus:border-[#1d63ed] focus:ring-2 focus:ring-blue-100"
          placeholder="N°"
        />

        <span className="text-slate-400">
          / {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={handleGoto}
          className="h-9 px-4 rounded-xl bg-[#1d63ed] hover:bg-blue-700 text-white text-xs font-bold transition-colors"
        >
          Aller
        </button>
      </div>
    </div>
  );
}
