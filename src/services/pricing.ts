import { prisma } from "@/lib/prisma";

const DEFAULT_LIQUIDITY_FACTOR = 0.65;

function getLiquidityFactor(): number {
  const raw = Number(process.env.LIQUIDITY_FACTOR);
  if (!Number.isNaN(raw) && raw > 0 && raw <= 1) {
    return raw;
  }
  return DEFAULT_LIQUIDITY_FACTOR;
}

export function buildComparisonUrls(termoBuscaLimpo: string): {
  urlGoogleShopping: string;
  urlMercadoLivre: string;
} {
  const clean = termoBuscaLimpo.trim();
  const encoded = encodeURIComponent(clean);
  const mlSlug = encodeURIComponent(clean.replace(/\s+/g, "-"));
  return {
    urlGoogleShopping: `https://www.google.com/search?tbm=shop&q=${encoded}`,
    urlMercadoLivre: `https://lista.mercadolivre.com.br/${mlSlug}`,
  };
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Consulta a API de busca do Mercado Livre (se disponivel/autorizada) e retorna a mediana dos precos.
 * Retorna null silenciosamente caso a API retorne 403 ou erro de rede.
 */
export async function fetchMercadoLivreMedianPrice(
  termoBuscaLimpo: string
): Promise<number | null> {
  const query = termoBuscaLimpo.trim();
  if (!query) return null;

  const headers: Record<string, string> = {
    "User-Agent": "Mozilla/5.0",
    Accept: "application/json",
  };
  const token = process.env.ML_ACCESS_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(
      `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(query)}&limit=10`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      results?: Array<{ price?: number }>;
    };
    const prices = (data.results ?? [])
      .map((r) => r.price)
      .filter((p): p is number => typeof p === "number" && p > 0);
    return computeMedian(prices);
  } catch {
    return null;
  }
}

/**
 * Atualiza URLs de comparacao, tenta preco do Mercado Livre (quando disponivel)
 * e recalcula valorMercadoEstimado, margemEstimada e roiPercentual no Lote.
 */
export async function applyPricingToLote(loteId: string): Promise<void> {
  const lote = await prisma.lote.findUnique({
    where: { id: loteId },
    include: { itens: true },
  });
  if (!lote) return;

  let valorMercadoTotal = 0;
  let itensPrecificados = 0;

  for (const item of lote.itens) {
    const termo = item.termoBuscaLimpo || item.descricaoOriginal.slice(0, 60);
    const { urlGoogleShopping, urlMercadoLivre } = buildComparisonUrls(termo);

    // Tenta ML somente se houver token configurado (evita 403 desnecessarios em lote)
    let precoUnitario = item.precoUnitarioEstimado;
    if (process.env.ML_ACCESS_TOKEN?.trim()) {
      const mlMedian = await fetchMercadoLivreMedianPrice(termo);
      if (mlMedian !== null) {
        precoUnitario = mlMedian;
      }
    }

    await prisma.itemLote.update({
      where: { id: item.id },
      data: {
        urlGoogleShopping,
        urlMercadoLivre,
        precoUnitarioEstimado: precoUnitario,
      },
    });

    if (precoUnitario !== null && precoUnitario > 0) {
      valorMercadoTotal += precoUnitario * item.quantidade;
      itensPrecificados++;
    }
  }

  const liquidityFactor = getLiquidityFactor();
  const valorMercadoEstimado = itensPrecificados > 0 ? valorMercadoTotal : null;
  const margemEstimada =
    valorMercadoEstimado !== null
      ? valorMercadoEstimado * liquidityFactor - lote.valorMinimo
      : null;
  const roiPercentual =
    margemEstimada !== null && lote.valorMinimo > 0
      ? (margemEstimada / lote.valorMinimo) * 100
      : null;

  await prisma.lote.update({
    where: { id: lote.id },
    data: {
      valorMercadoEstimado,
      margemEstimada,
      roiPercentual,
    },
  });
}
