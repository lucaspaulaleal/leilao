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

const KNOWN_NOTICE_IMAGE_HASHES = new Set([
  "98285156264f73bd25fd2c1e87b0a7d4",
]);

export function extractSleImageHash(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/_([a-f0-9]{32})\.[a-z0-9]+$/i);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Detecta hashes de imagens repetidas em varios lotes (ex: banners de aviso padrao).
 */
export function detectRepeatedImageHashes(
  lotes: Array<{ imagensJson: Array<{ src?: string; min?: string }> }>
): Set<string> {
  const counts = new Map<string, number>();
  for (const lote of lotes) {
    const imgs = Array.isArray(lote.imagensJson) ? lote.imagensJson : [];
    const seenInLot = new Set<string>();
    for (const img of imgs) {
      const hash = extractSleImageHash(img.min || img.src);
      if (hash && !seenInLot.has(hash)) {
        seenInLot.add(hash);
        counts.set(hash, (counts.get(hash) ?? 0) + 1);
      }
    }
  }
  const repeated = new Set<string>(KNOWN_NOTICE_IMAGE_HASHES);
  for (const [hash, count] of counts.entries()) {
    if (count >= 3) {
      repeated.add(hash);
    }
  }
  return repeated;
}

/**
 * Retorna o indice da primeira imagem que nao seja um aviso/banner padrao.
 */
export function pickCoverImageIndex(
  imagens: Array<{ src?: string; min?: string }>,
  ignoredHashes: Set<string> = KNOWN_NOTICE_IMAGE_HASHES
): number {
  if (!Array.isArray(imagens) || imagens.length === 0) return 0;
  const idx = imagens.findIndex((img) => {
    const hash = extractSleImageHash(img.min || img.src);
    return !hash || !ignoredHashes.has(hash);
  });
  return idx >= 0 ? idx : 0;
}
