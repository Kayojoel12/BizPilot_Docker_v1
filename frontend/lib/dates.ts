// Dates au format de l'interface : « 12 Déc 2026 » ou « 12 Déc 2026, 14:35 ».

export const MOIS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];

const pad = (n: number) => String(n).padStart(2, "0");

export function formatFrDate(d: Date = new Date(), withTime = false): string {
  const base = `${pad(d.getDate())} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  return withTime ? `${base}, ${pad(d.getHours())}:${pad(d.getMinutes())}` : base;
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\./g, "");
const MOIS_NORM = MOIS.map(norm);
const MOIS_LONGS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** Lit une date saisie dans l'interface (format français, ISO ou JJ/MM/AAAA). */
export function parseFrDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === "number") {
    // numéro de série Excel
    const d = new Date(Math.round((value - 25569) * 86400 * 1000));
    return isNaN(d.getTime()) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  const s = value.trim();
  if (/^aujourd/i.test(s)) return new Date();
  if (/^hier/i.test(s)) return new Date(Date.now() - 86400000);

  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(y, Number(m[2]) - 1, Number(m[1]));
  }

  m = s.match(/^(\d{1,2})\s+([A-Za-zÀ-ÿ.]+)\s+(\d{4})(?:,?\s*(\d{1,2}):(\d{2}))?/);
  if (m) {
    const mo = norm(m[2]);
    let idx = MOIS_NORM.indexOf(mo);
    if (idx < 0) idx = MOIS_LONGS.findIndex((l) => l.startsWith(mo) || mo.startsWith(l.slice(0, 3)));
    if (idx >= 0) return new Date(Number(m[3]), idx, Number(m[1]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export type PeriodKey = "S1" | "S2" | "Année" | "T1" | "T2" | "T3" | "T4";

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  S1: "1er semestre (janv. – juin)",
  S2: "2e semestre (juil. – déc.)",
  "Année": "Exercice complet",
  T1: "1er trimestre",
  T2: "2e trimestre",
  T3: "3e trimestre",
  T4: "4e trimestre",
};

export function periodRange(year: number, key: PeriodKey): { start: Date; end: Date } {
  const ranges: Record<PeriodKey, [number, number]> = {
    S1: [0, 5], S2: [6, 11], "Année": [0, 11], T1: [0, 2], T2: [3, 5], T3: [6, 8], T4: [9, 11],
  };
  const [a, b] = ranges[key];
  return { start: new Date(year, a, 1), end: new Date(year, b + 1, 0, 23, 59, 59) };
}

export function inRange(d: Date | null, r: { start: Date; end: Date }): boolean {
  return !!d && d >= r.start && d <= r.end;
}

/** Montant en DH avec espaces normales (compatibles PDF). */
export function dh(n: number, decimals = 2): string {
  const v = (Math.round((Number(n) || 0) * 100) / 100).toFixed(decimals);
  const [i, f] = v.split(".");
  const neg = i.startsWith("-");
  const digits = (neg ? i.slice(1) : i).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${neg ? "-" : ""}${digits}${f ? "," + f : ""}`;
}
