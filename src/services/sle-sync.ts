import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { edleToId } from "@/lib/utils";
import type { Prisma } from "@prisma/client";

const SLE_BASE_URL = "https://www25.receita.fazenda.gov.br/sle-sociedade/api";
const SLE_HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Accept: "application/json",
};

const MAX_CONCURRENCY = 5;
const REQUEST_DELAY_MS = 300;

const PortalEditalSchema = z.object({
  edle: z.string(),
  edital: z.string().optional().default(""),
  codigoSituacao: z.number().optional().default(0),
  permitePF: z.boolean().optional().default(false),
  orgao: z.string().optional().default(""),
  cidade: z.string().optional().default(""),
  dataInicioPropostas: z.string().nullable().optional(),
  dataFimPropostas: z.string().nullable().optional(),
  dataAberturaLances: z.string().nullable().optional(),
  lotes: z.number().optional().default(0),
});

const PortalResponseSchema = z.object({
  situacoes: z
    .array(
      z.object({
        codigoSituacao: z.number(),
        label: z.string(),
        lista: z.array(PortalEditalSchema).optional().default([]),
      })
    )
    .optional()
    .default([]),
});

const SleImageSchema = z.object({
  imllNrSq: z.number().optional(),
  src: z.string().optional(),
  min: z.string().optional(),
  w: z.number().optional(),
  h: z.number().optional(),
});

const EditalLoteSummarySchema = z.object({
  loleNrSq: z.number(),
  tipo: z.string().optional().default("Outros"),
  situacaoLote: z.number().optional().default(0),
  valorMinimo: z.number().optional().default(0),
  valorAvaliacao: z.number().nullable().optional(),
  permitePF: z.boolean().optional().default(false),
  nrAvisos: z.number().optional().default(0),
  nrErratas: z.number().optional().default(0),
  imagens: z.array(SleImageSchema).optional().default([]),
});

const EditalDetailResponseSchema = z.object({
  edle: z.string().optional(),
  edital: z.string().optional(),
  situacao: z.union([z.string(), z.number()]).nullable().optional(),
  permitePF: z.boolean().optional(),
  orgao: z.string().optional(),
  cidade: z.string().optional(),
  dataInicioPropostas: z.string().nullable().optional(),
  dataFimPropostas: z.string().nullable().optional(),
  dataClassificacao: z.string().nullable().optional(),
  dataAberturaLances: z.string().nullable().optional(),
  formaContato: z.string().nullable().optional(),
  listaLotes: z.array(EditalLoteSummarySchema).nullable().optional(),
});

const LoteDetailResponseSchema = z.object({
  avisosErratas: z
    .array(
      z.object({
        data: z.string().nullable().optional(),
        codigoTipo: z.union([z.string(), z.number()]).nullable().optional(),
        tipo: z.string().nullable().optional(),
        texto: z.string().nullable().optional(),
      })
    )
    .nullable()
    .optional(),
  itensDetalhesLote: z
    .array(
      z.object({
        recintoArmazenador: z.string().nullable().optional(),
        nrReferencia: z.union([z.string(), z.number()]).nullable().optional(),
        quantidade: z.number().nullable().optional(),
        unMedida: z.string().nullable().optional(),
        descricao: z.string().nullable().optional(),
      })
    )
    .nullable()
    .optional(),
  imagens: z.array(SleImageSchema).nullable().optional(),
});

function parseSleDate(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  // Format "YYYY-MM-DD HH:mm" in Brasilia (-03:00)
  const isoCandidate = trimmed.includes("T")
    ? trimmed
    : `${trimmed.replace(" ", "T")}:00-03:00`;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function extractUf(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(/\/([A-Z]{2})\b/);
  return match ? match[1] : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchSleJson<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const url = `${SLE_BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: SLE_HEADERS,
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`SLE API error ${res.status} at ${url}`);
  }
  const raw = await res.json();
  return schema.parse(raw);
}

/**
 * Executa tarefas em lote respeitando limite de concorrencia e delay obrigatorio.
 */
async function runWithRateLimit<T>(
  items: T[],
  worker: (item: T) => Promise<void>
): Promise<{ processed: number; errors: number }> {
  let index = 0;
  let processed = 0;
  let errors = 0;

  async function next(): Promise<void> {
    while (index < items.length) {
      const currentIdx = index++;
      const item = items[currentIdx];
      try {
        await worker(item);
        processed++;
      } catch (err) {
        errors++;
        console.error("[SLE Sync] Erro ao processar lote:", err);
      }
      if (index < items.length) {
        await sleep(REQUEST_DELAY_MS);
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(MAX_CONCURRENCY, items.length) },
    () => next()
  );
  await Promise.all(workers);
  return { processed, errors };
}

export interface SyncPortalResult {
  editaisSincronizados: number;
  situacoes: { label: string; count: number }[];
}

/**
 * Nivel 1: Consome /api/portal e faz upsert de todos os editais ativos e proximos.
 */
export async function syncPortal(): Promise<SyncPortalResult> {
  const data = await fetchSleJson("/portal", PortalResponseSchema);
  let editaisSincronizados = 0;
  const situacoes: { label: string; count: number }[] = [];

  for (const situacao of data.situacoes) {
    const lista = situacao.lista ?? [];
    situacoes.push({ label: situacao.label, count: lista.length });

    for (const item of lista) {
      const id = edleToId(item.edle);
      await prisma.edital.upsert({
        where: { id },
        create: {
          id,
          edle: item.edle,
          codigoFormatado: item.edital || item.edle,
          situacaoLabel: situacao.label,
          orgao: item.orgao,
          cidade: item.cidade,
          permitePF: item.permitePF,
          dataInicioPropostas: parseSleDate(item.dataInicioPropostas),
          dataFimPropostas: parseSleDate(item.dataFimPropostas),
          dataAberturaLances: parseSleDate(item.dataAberturaLances),
          totalLotes: item.lotes,
          ultimaSincronizacao: new Date(),
        },
        update: {
          codigoFormatado: item.edital || item.edle,
          situacaoLabel: situacao.label,
          orgao: item.orgao,
          cidade: item.cidade,
          permitePF: item.permitePF,
          dataInicioPropostas: parseSleDate(item.dataInicioPropostas),
          dataFimPropostas: parseSleDate(item.dataFimPropostas),
          dataAberturaLances: parseSleDate(item.dataAberturaLances),
          totalLotes: item.lotes,
          ultimaSincronizacao: new Date(),
        },
      });
      editaisSincronizados++;
    }
  }

  return { editaisSincronizados, situacoes };
}

export interface SyncEditalOptions {
  apenasPF?: boolean;
  limite?: number;
  forcarDetalhes?: boolean;
}

export interface SyncEditalResult {
  editalId: string;
  edle: string;
  totalLotesEdital: number;
  lotesResumoAtualizados: number;
  lotesDetalhesSincronizados: number;
  errosDetalhes: number;
}

/**
 * Nivel 2: Consome /api/edital/{edle} e /api/lote/{edle}/{loleNrSq}.
 */
export async function syncEdital(
  edleOrId: string,
  options: SyncEditalOptions = {}
): Promise<SyncEditalResult> {
  const { apenasPF = false, limite, forcarDetalhes = false } = options;

  // Aceita tanto edle ("100100/6/2026") quanto id ("100100-6-2026")
  const existingEdital = await prisma.edital.findFirst({
    where: {
      OR: [{ edle: edleOrId }, { id: edleOrId }],
    },
  });

  const edle = existingEdital?.edle ?? edleOrId.replace(/-/g, "/");
  const editalId = existingEdital?.id ?? edleToId(edle);

  const detail = await fetchSleJson(`/edital/${edle}`, EditalDetailResponseSchema);
  const listaLotes = detail.listaLotes ?? [];
  const situacaoLabel =
    typeof detail.situacao === "string" && detail.situacao.trim()
      ? detail.situacao
      : existingEdital?.situacaoLabel ||
        (detail.situacao === 3
          ? "Aberto para Proposta"
          : detail.situacao === 2
            ? "Próximos Editais"
            : "Desconhecida");

  await prisma.edital.upsert({
    where: { id: editalId },
    create: {
      id: editalId,
      edle,
      codigoFormatado: detail.edital || existingEdital?.codigoFormatado || edle,
      situacaoLabel,
      orgao: detail.orgao || existingEdital?.orgao || "",
      cidade: detail.cidade || existingEdital?.cidade || "",
      permitePF: detail.permitePF ?? existingEdital?.permitePF ?? false,
      dataInicioPropostas: parseSleDate(detail.dataInicioPropostas),
      dataFimPropostas: parseSleDate(detail.dataFimPropostas),
      dataClassificacao: parseSleDate(detail.dataClassificacao),
      dataAberturaLances: parseSleDate(detail.dataAberturaLances),
      formaContato: detail.formaContato ?? null,
      totalLotes: listaLotes.length,
      ultimaSincronizacao: new Date(),
    },
    update: {
      codigoFormatado: detail.edital || existingEdital?.codigoFormatado || edle,
      situacaoLabel,
      orgao: detail.orgao || existingEdital?.orgao || "",
      cidade: detail.cidade || existingEdital?.cidade || "",
      permitePF: detail.permitePF ?? existingEdital?.permitePF ?? false,
      dataInicioPropostas: parseSleDate(detail.dataInicioPropostas),
      dataFimPropostas: parseSleDate(detail.dataFimPropostas),
      dataClassificacao: parseSleDate(detail.dataClassificacao),
      dataAberturaLances: parseSleDate(detail.dataAberturaLances),
      formaContato: detail.formaContato ?? null,
      totalLotes: listaLotes.length,
      ultimaSincronizacao: new Date(),
    },
  });

  const existingLotes = await prisma.lote.findMany({
    where: { editalId },
    select: {
      id: true,
      nrAvisos: true,
      nrErratas: true,
      detalhesSincronizados: true,
    },
  });
  const existingMap = new Map(existingLotes.map((l) => [l.id, l]));

  let lotesResumoAtualizados = 0;
  const lotesParaDetalhar: { loteId: string; numero: number }[] = [];

  for (const loteSummary of listaLotes) {
    const loteId = `${editalId}_${loteSummary.loleNrSq}`;
    const prev = existingMap.get(loteId);
    const houveAlteracaoAvisos =
      prev !== undefined &&
      (loteSummary.nrAvisos > prev.nrAvisos || loteSummary.nrErratas > prev.nrErratas);

    const desagioOficialPct =
      loteSummary.valorAvaliacao && loteSummary.valorAvaliacao > 0
        ? (1 - loteSummary.valorMinimo / loteSummary.valorAvaliacao) * 100
        : null;

    const imagensJson = loteSummary.imagens as unknown as Prisma.InputJsonValue;

    await prisma.lote.upsert({
      where: { id: loteId },
      create: {
        id: loteId,
        editalId,
        numero: loteSummary.loleNrSq,
        tipo: loteSummary.tipo,
        situacaoLote: loteSummary.situacaoLote,
        valorMinimo: loteSummary.valorMinimo,
        valorAvaliacao: loteSummary.valorAvaliacao ?? null,
        desagioOficialPct,
        permitePF: loteSummary.permitePF,
        nrAvisos: loteSummary.nrAvisos,
        nrErratas: loteSummary.nrErratas,
        imagensJson,
        uf: extractUf(detail.cidade),
      },
      update: {
        tipo: loteSummary.tipo,
        situacaoLote: loteSummary.situacaoLote,
        valorMinimo: loteSummary.valorMinimo,
        valorAvaliacao: loteSummary.valorAvaliacao ?? null,
        desagioOficialPct,
        permitePF: loteSummary.permitePF,
        nrAvisos: loteSummary.nrAvisos,
        nrErratas: loteSummary.nrErratas,
        imagensJson,
        ...(houveAlteracaoAvisos
          ? { detalhesSincronizados: false, statusAnalise: "PENDENTE" }
          : {}),
      },
    });
    lotesResumoAtualizados++;

    const precisaDetalhe =
      forcarDetalhes || !prev || !prev.detalhesSincronizados || houveAlteracaoAvisos;
    const passaFiltroPF = !apenasPF || loteSummary.permitePF;

    if (precisaDetalhe && passaFiltroPF) {
      lotesParaDetalhar.push({ loteId, numero: loteSummary.loleNrSq });
    }
  }

  const fila =
    typeof limite === "number" && limite > 0
      ? lotesParaDetalhar.slice(0, limite)
      : lotesParaDetalhar;

  const { processed, errors } = await runWithRateLimit(fila, async ({ loteId, numero }) => {
    const loteDetail = await fetchSleJson(
      `/lote/${edle}/${numero}`,
      LoteDetailResponseSchema
    );

    const itensLista = loteDetail.itensDetalhesLote ?? [];
    const avisosLista = loteDetail.avisosErratas ?? [];
    const imagensLista = loteDetail.imagens ?? [];
    const recintoPrincipal = itensLista[0]?.recintoArmazenador || null;
    const ufExtraida = extractUf(recintoPrincipal) || extractUf(detail.cidade);

    await prisma.$transaction(async (tx) => {
      await tx.itemLote.deleteMany({ where: { loteId } });

      if (itensLista.length > 0) {
        await tx.itemLote.createMany({
          data: itensLista.map((item) => ({
            loteId,
            descricaoOriginal: item.descricao ?? "",
            quantidade: item.quantidade ?? 1,
            unMedida: item.unMedida ?? "UN",
            recintoArmazenador: item.recintoArmazenador ?? "",
          })),
        });
      }

      await tx.lote.update({
        where: { id: loteId },
        data: {
          recintoPrincipal,
          uf: ufExtraida,
          avisosJson: avisosLista as unknown as Prisma.InputJsonValue,
          ...(imagensLista.length > 0
            ? { imagensJson: imagensLista as unknown as Prisma.InputJsonValue }
            : {}),
          detalhesSincronizados: true,
        },
      });
    });
  });

  return {
    editalId,
    edle,
    totalLotesEdital: listaLotes.length,
    lotesResumoAtualizados,
    lotesDetalhesSincronizados: processed,
    errosDetalhes: errors,
  };
}
