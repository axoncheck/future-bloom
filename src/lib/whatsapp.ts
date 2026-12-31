import { maskPhone } from "@/lib/masks";

// DDDs brasileiros válidos (ANATEL).
export const VALID_BRAZILIAN_DDDS = new Set<string>([
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "21",
  "22",
  "24",
  "27",
  "28",
  "31",
  "32",
  "33",
  "34",
  "35",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "51",
  "53",
  "54",
  "55",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "67",
  "68",
  "69",
  "71",
  "73",
  "74",
  "75",
  "77",
  "79",
  "81",
  "82",
  "83",
  "84",
  "85",
  "86",
  "87",
  "88",
  "89",
  "91",
  "92",
  "93",
  "94",
  "95",
  "96",
  "97",
  "98",
  "99",
]);

function digitsOnly(value: string): string {
  return String(value ?? "").replace(/\D/g, "");
}

/**
 * Normaliza celular brasileiro para o formato canônico 55DDD9XXXXXXXX.
 * Aceita entrada com/sem +55, com/sem 9 em números legados de 8 dígitos.
 * Retorna null quando não é um celular brasileiro válido.
 */
export function normalizeBrazilianWhatsapp(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return null;

  let local = digits;
  if (local.length === 13 && local.startsWith("55")) {
    local = local.slice(2);
  } else if (local.length === 12 && local.startsWith("55")) {
    local = local.slice(2);
    if (!/^[6-9]/.test(local.slice(2))) return null;
    local = `${local.slice(0, 2)}9${local.slice(2)}`;
  } else if (local.length === 10) {
    if (!/^[6-9]/.test(local.slice(2))) return null;
    local = `${local.slice(0, 2)}9${local.slice(2)}`;
  }

  if (!/^[1-9]{2}9[0-9]{8}$/.test(local)) return null;
  if (!VALID_BRAZILIAN_DDDS.has(local.slice(0, 2))) return null;

  return `55${local}`;
}

/** Converte o valor canônico salvo no banco para o texto mascarado exibido no input. */
export function ownerWhatsappToInput(stored: string | null | undefined): string {
  if (!stored) return "";
  const digits = digitsOnly(stored);
  let local = digits;
  if (local.length === 13 && local.startsWith("55")) local = local.slice(2);
  else if (local.length === 12 && local.startsWith("55")) local = local.slice(2);
  return maskPhone(local);
}

/** Máscara de digitação/paste para o campo (remove +55 colado e limita a 11 dígitos locais). */
export function maskOwnerWhatsappInput(value: string): string {
  let digits = digitsOnly(value);
  if (digits.length >= 12 && digits.startsWith("55")) digits = digits.slice(2);
  return maskPhone(digits.slice(0, 11));
}

export function normalizeReportTimeInput(
  value: string | null | undefined,
  fallback = "18:00",
): string {
  const match = String(value ?? "").match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!match) return fallback;
  return `${match[1]}:${match[2]}`;
}
