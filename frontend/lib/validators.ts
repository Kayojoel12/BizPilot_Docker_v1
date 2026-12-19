export function isValidName(name: string): boolean {
  if (!name || name.trim().length < 2) return false;
  return /^[\p{L}\s\-']+$/u.test(name.trim());
}

export function cleanPhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, "");
}

export function isValidCountryCode(code: string): boolean {
  return /^\+\d{1,3}$/.test(code.trim());
}

export function isValidPhone(phone: string): boolean {
  const cleaned = cleanPhone(phone);
  return /^\+\d{1,3}\d{6,14}$/.test(cleaned);
}

export function formatPhone(phone: string): string {
  const cleaned = cleanPhone(phone);
  const match = cleaned.match(/^(\+\d{1,3})(\d+)$/);
  if (!match) return phone;
  const [, code, rest] = match;
  const groups = rest.match(/.{1,2}/g) || [];
  return `${code} ${groups.join(" ")}`;
}

export const COUNTRY_CODE_HINTS = [
  { code: "+212", country: "Maroc" },
  { code: "+33", country: "France" },
  { code: "+32", country: "Belgique" },
  { code: "+41", country: "Suisse" },
  { code: "+1", country: "USA/Canada" },
  { code: "+44", country: "Royaume-Uni" },
  { code: "+34", country: "Espagne" },
  { code: "+49", country: "Allemagne" },
  { code: "+39", country: "Italie" },
  { code: "+971", country: "Émirats" },
];