import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return `${value.toFixed(1)}%`;
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

/**
 * Converte edle da API ("100100/6/2026") para slug seguro de URL ("100100-6-2026").
 */
export function edleToId(edle: string): string {
  return edle.trim().replace(/\//g, "-");
}

/**
 * Resolve URLs de imagem vindas da API do SLE.
 */
export function resolveSleImageUrl(srcOrMin: string | null | undefined): string | null {
  if (!srcOrMin) return null;
  if (srcOrMin.startsWith("http://") || srcOrMin.startsWith("https://") || srcOrMin.startsWith("data:")) {
    return srcOrMin;
  }
  const path = srcOrMin.startsWith("/") ? srcOrMin : `/${srcOrMin}`;
  return `https://www25.receita.fazenda.gov.br${path}`;
}
