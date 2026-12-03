import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { applyPricingToLote } from "@/services/pricing";

const ALLOWED_RISK_TAGS = [
  "APENAS_PJ",
  "OUTRO_ESTADO",
  "AVARIADO",
  "SEM_TESTE",
  "SUCATA",
  "SEM_ACESSORIOS",
] as const;

type RiskTag = (typeof ALLOWED_RISK_TAGS)[number];

const AiResponseSchema = z.object({
  resumoIa: z.string(),
  tagsRisco: z.array(z.string()),
  itens: z.array(
    z.object({
      itemId: z.string(),
      marcaIa: z.string().nullable().optional(),
      modeloIa: z.string().nullable().optional(),
      termoBuscaLimpo: z.string(),
      precoUnitarioEstimadoBrl: z.number().nullable().optional(),
    })
  ),
});

const FREE_TIER_DELAY_MS = 4200;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Limpeza deterministica para funcionar com custo zero mesmo sem GEMINI_API_KEY.
 */
function cleanDescriptionDeterministic(raw: string): string {
  return raw
    .replace(/\/{2,}/g, " ")
    .replace(/["“”]?VEDADA A COMERCIALIZA[ÇC][ÃA]O["“”]?/gi, " ")
    .replace(/\bPAIS\s*:\s*[^\s-]+/gi, " ")
    .replace(/\bIMEI\s*[:\-]?\s*\d+/gi, " ")
    .replace(/\b(S\/N|N\/S|SERIE|SERIAL|REF\.?|COD\.?|LOTE)\s*[:#-]?\s*[A-Z0-9-]+/gi, " ")
    .replace(/\b[A-Z0-9]{10,}\b/g, " ")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 8)
    .join(" ");
}

function detectDeterministicRisks(params: {
  permitePF: boolean;
  uf: string | null;
  avisosText: string;
  descricoesText: string;
}): RiskTag[] {
  const tags = new Set<RiskTag>();
  const fullText = `${params.avisosText} ${params.descricoesText}`.toUpperCase();

  if (!params.permitePF) {
    tags.add("APENAS_PJ");
  }

  const userUf = process.env.USER_UF?.trim().toUpperCase();
  if (userUf && params.uf && params.uf.toUpperCase() !== userUf) {
    tags.add("OUTRO_ESTADO");
  }

  if (/(AVARIAD|DANIFICAD|QUEBRAD|DEFEITO|SINISTR|OXIDAD|AMASSAD)/.test(fullText)) {
    tags.add("AVARIADO");
  }
  if (/(SEM TESTE|NAO TESTAD|NÃO TESTAD|NO ESTADO EM QUE SE ENCONTRA)/.test(fullText)) {
    tags.add("SEM_TESTE");
  }
  if (/(SUCATA|INservIVEL|INSERVÍVEL|DESMANCHE)/.test(fullText)) {
    tags.add("SUCATA");
  }
  if (/(SEM ACESSOR|SEM CABO|SEM FONTE|SEM CONTROLE|SEM BATERIA|INCOMPLET)/.test(fullText)) {
    tags.add("SEM_ACESSORIOS");
  }

  return Array.from(tags);
}

async function analyzeWithGemini(lote: {
  id: string;
  permitePF: boolean;
  uf: string | null;
  valorMinimo: number;
  avisosJson: unknown;
  itens: Array<{
    id: string;
    descricaoOriginal: string;
    quantidade: number;
    unMedida: string;
  }>;
}): Promise<z.infer<typeof AiResponseSchema>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const ai = new GoogleGenAI({ apiKey });
  const userUf = process.env.USER_UF?.trim().toUpperCase() || "NAO_INFORMADA";

  const prompt = `Você é um analista especialista em leilões da Receita Federal do Brasil.
Analise este lote e retorne JSON estrito:
- Lote ID: ${lote.id}
- Permite Pessoa Física (PF): ${lote.permitePF}
- UF do Lote: ${lote.uf ?? "Desconhecida"} (UF do usuário: ${userUf})
- Lance Mínimo: R$ ${lote.valorMinimo}
- Avisos/Erratas: ${JSON.stringify(lote.avisosJson)}
- Itens:
${lote.itens
  .map(
    (it) =>
      `  * itemId="${it.id}" | qtd=${it.quantidade} ${it.unMedida} | desc="${it.descricaoOriginal}"`
  )
  .join("\n")}

Instruções:
1. Para cada item, extraia marcaIa, modeloIa, um termoBuscaLimpo curto para buscar no Google Shopping/Mercado Livre (remova S/N, números de série, códigos internos e ////) e estime precoUnitarioEstimadoBrl (preço unitário conservador de mercado no Brasil em BRL; use null se for impossível estimar).
2. Em resumoIa, escreva 1 frase curta e objetiva resumindo o que há no lote.
3. Em tagsRisco, use SOMENTE valores desta lista quando aplicável: APENAS_PJ, OUTRO_ESTADO, AVARIADO, SEM_TESTE, SUCATA, SEM_ACESSORIOS.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          resumoIa: { type: Type.STRING },
          tagsRisco: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          itens: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemId: { type: Type.STRING },
                marcaIa: { type: Type.STRING, nullable: true },
                modeloIa: { type: Type.STRING, nullable: true },
                termoBuscaLimpo: { type: Type.STRING },
                precoUnitarioEstimadoBrl: { type: Type.NUMBER, nullable: true },
              },
              required: ["itemId", "termoBuscaLimpo"],
            },
          },
        },
        required: ["resumoIa", "tagsRisco", "itens"],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Empty response from Gemini");
  }
  return AiResponseSchema.parse(JSON.parse(text));
}

export interface AnalyzeResult {
  loteId: string;
  mode: "gemini" | "fallback";
  status: "PROCESSADO" | "ERRO";
  error?: string;
}

/**
 * Analisa um unico lote (usa Gemini se GEMINI_API_KEY estiver configurada, ou fallback local gratuito).
 */
export async function analyzeLote(loteId: string): Promise<AnalyzeResult> {
  const lote = await prisma.lote.findUnique({
    where: { id: loteId },
    include: { itens: true },
  });

  if (!lote) {
    return { loteId, mode: "fallback", status: "ERRO", error: "Lote não encontrado" };
  }

  const avisosText = JSON.stringify(lote.avisosJson ?? []);
  const descricoesText = lote.itens.map((i) => i.descricaoOriginal).join(" ");
  const deterministicRisks = detectDeterministicRisks({
    permitePF: lote.permitePF,
    uf: lote.uf,
    avisosText,
    descricoesText,
  });

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());

  try {
    if (hasGeminiKey) {
      const aiResult = await analyzeWithGemini(lote);
      const validAiTags = aiResult.tagsRisco.filter((t): t is RiskTag =>
        (ALLOWED_RISK_TAGS as readonly string[]).includes(t)
      );
      const mergedRisks = Array.from(new Set([...deterministicRisks, ...validAiTags]));

      for (const itemResult of aiResult.itens) {
        const exists = lote.itens.some((i) => i.id === itemResult.itemId);
        if (!exists) continue;
        await prisma.itemLote.update({
          where: { id: itemResult.itemId },
          data: {
            marcaIa: itemResult.marcaIa ?? null,
            modeloIa: itemResult.modeloIa ?? null,
            termoBuscaLimpo: itemResult.termoBuscaLimpo,
            precoUnitarioEstimado: itemResult.precoUnitarioEstimadoBrl ?? null,
          },
        });
      }

      await prisma.lote.update({
        where: { id: lote.id },
        data: {
          resumoIa: aiResult.resumoIa,
          tagsRisco: mergedRisks,
          statusAnalise: "PROCESSADO",
        },
      });

      await applyPricingToLote(lote.id);
      return { loteId, mode: "gemini", status: "PROCESSADO" };
    }

    // Modo fallback gratuito sem GEMINI_API_KEY
    for (const item of lote.itens) {
      const cleaned = cleanDescriptionDeterministic(item.descricaoOriginal);
      await prisma.itemLote.update({
        where: { id: item.id },
        data: {
          termoBuscaLimpo: cleaned || item.descricaoOriginal.slice(0, 50),
        },
      });
    }

    const firstClean = lote.itens[0]
      ? cleanDescriptionDeterministic(lote.itens[0].descricaoOriginal)
      : lote.tipo;
    const resumoFallback =
      lote.itens.length > 1
        ? `${firstClean} (+ ${lote.itens.length - 1} itens)`
        : firstClean;

    await prisma.lote.update({
      where: { id: lote.id },
      data: {
        resumoIa: resumoFallback,
        tagsRisco: deterministicRisks,
        statusAnalise: "PROCESSADO",
      },
    });

    await applyPricingToLote(lote.id);
    return { loteId, mode: "fallback", status: "PROCESSADO" };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido na análise";
    await prisma.lote.update({
      where: { id: lote.id },
      data: { statusAnalise: "ERRO" },
    });
    return {
      loteId,
      mode: hasGeminiKey ? "gemini" : "fallback",
      status: "ERRO",
      error: message,
    };
  }
}

/**
 * Analisa lotes sincronizados com status PENDENTE (respeitando limite gratuito do Gemini).
 */
export async function analyzePendingLotes(options?: {
  editalId?: string;
  limite?: number;
}): Promise<{
  totalProcessados: number;
  sucesso: number;
  erros: number;
  restantes: number;
  resultados: AnalyzeResult[];
}> {
  const { editalId, limite = 20 } = options ?? {};

  const where = {
    detalhesSincronizados: true,
    statusAnalise: "PENDENTE" as const,
    ...(editalId ? { editalId } : {}),
  };

  const pendentes = await prisma.lote.findMany({
    where,
    orderBy: [{ desagioOficialPct: "desc" }, { numero: "asc" }],
    take: limite,
    select: { id: true },
  });

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const resultados: AnalyzeResult[] = [];

  for (let i = 0; i < pendentes.length; i++) {
    const res = await analyzeLote(pendentes[i].id);
    resultados.push(res);
    if (hasGeminiKey && i < pendentes.length - 1) {
      await sleep(FREE_TIER_DELAY_MS);
    }
  }

  const restantes = await prisma.lote.count({ where });

  return {
    totalProcessados: resultados.length,
    sucesso: resultados.filter((r) => r.status === "PROCESSADO").length,
    erros: resultados.filter((r) => r.status === "ERRO").length,
    restantes,
    resultados,
  };
}
