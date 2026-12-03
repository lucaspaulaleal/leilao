import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const CRITICAL_RISK_TAGS = ["SUCATA", "AVARIADO"];

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const editalId = sp.get("editalId") || undefined;
    const uf = sp.get("uf") || undefined;
    const tipos = sp
      .getAll("tipo")
      .flatMap((v) => v.split(","))
      .map((v) => v.trim())
      .filter(Boolean);
    const apenasPF = sp.get("apenasPF") === "true";
    const apenasFavoritos = sp.get("apenasFavoritos") === "true";
    const ocultarRiscos = sp.get("ocultarRiscos") === "true";
    const minValorRaw = sp.get("minValor") ? Number(sp.get("minValor")) : undefined;
    const maxValorRaw = sp.get("maxValor") ? Number(sp.get("maxValor")) : undefined;
    const minValor =
      minValorRaw !== undefined && !Number.isNaN(minValorRaw) ? minValorRaw : undefined;
    const maxValor =
      maxValorRaw !== undefined && !Number.isNaN(maxValorRaw) ? maxValorRaw : undefined;
    const dataLimite = sp.get("dataLimite") || undefined;
    const minDesagioRaw = sp.get("minDesagio") ? Number(sp.get("minDesagio")) : undefined;
    const minDesagio =
      minDesagioRaw !== undefined && !Number.isNaN(minDesagioRaw) ? minDesagioRaw : undefined;
    const apenasDetalhados = sp.get("apenasDetalhados") === "true";
    const q = sp.get("q")?.trim() || undefined;
    const sort = sp.get("sort") || "desagio";

    const where: Prisma.LoteWhereInput = {
      ...(editalId ? { editalId } : {}),
      ...(uf ? { uf } : {}),
      ...(tipos.length > 0 ? { tipo: { in: tipos } } : {}),
      ...(apenasPF ? { permitePF: true } : {}),
      ...(apenasFavoritos ? { favorito: true } : {}),
      ...(apenasDetalhados ? { detalhesSincronizados: true } : {}),
      ...(minDesagio !== undefined ? { desagioOficialPct: { gte: minDesagio } } : {}),
      ...(ocultarRiscos
        ? { NOT: { tagsRisco: { hasSome: CRITICAL_RISK_TAGS } } }
        : {}),
      ...(minValor !== undefined || maxValor !== undefined
        ? {
            valorMinimo: {
              ...(minValor !== undefined ? { gte: minValor } : {}),
              ...(maxValor !== undefined ? { lte: maxValor } : {}),
            },
          }
        : {}),
      ...(dataLimite
        ? { edital: { dataFimPropostas: { lte: new Date(`${dataLimite}T23:59:59-03:00`) } } }
        : {}),
      ...(q
        ? {
            OR: [
              { resumoIa: { contains: q, mode: "insensitive" } },
              { tipo: { contains: q, mode: "insensitive" } },
              { recintoPrincipal: { contains: q, mode: "insensitive" } },
              { edital: { cidade: { contains: q, mode: "insensitive" } } },
              {
                itens: {
                  some: {
                    OR: [
                      { descricaoOriginal: { contains: q, mode: "insensitive" } },
                      { termoBuscaLimpo: { contains: q, mode: "insensitive" } },
                      { marcaIa: { contains: q, mode: "insensitive" } },
                      { modeloIa: { contains: q, mode: "insensitive" } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    let orderBy: Prisma.LoteOrderByWithRelationInput[] = [
      { margemEstimada: { sort: "desc", nulls: "last" } },
      { desagioOficialPct: { sort: "desc", nulls: "last" } },
    ];

    if (sort === "roi") {
      orderBy = [
        { roiPercentual: { sort: "desc", nulls: "last" } },
        { desagioOficialPct: { sort: "desc", nulls: "last" } },
      ];
    } else if (sort === "desagio") {
      orderBy = [{ desagioOficialPct: { sort: "desc", nulls: "last" } }];
    } else if (sort === "menor_lance") {
      orderBy = [{ valorMinimo: "asc" }];
    } else if (sort === "encerramento") {
      orderBy = [{ edital: { dataFimPropostas: "asc" } }, { numero: "asc" }];
    }

    const [totalMatching, lotes, rawUfs, rawTipos] = await Promise.all([
      prisma.lote.count({ where }),
      prisma.lote.findMany({
        where,
        orderBy,
        take: 120,
        include: {
          edital: {
            select: {
              id: true,
              edle: true,
              codigoFormatado: true,
              cidade: true,
              situacaoLabel: true,
              dataFimPropostas: true,
            },
          },
          _count: { select: { itens: true } },
        },
      }),
      prisma.lote.findMany({
        where: editalId ? { editalId } : undefined,
        distinct: ["uf"],
        select: { uf: true },
      }),
      prisma.lote.findMany({
        where: editalId ? { editalId } : undefined,
        distinct: ["tipo"],
        select: { tipo: true },
      }),
    ]);

    const facets = {
      ufs: rawUfs
        .map((r) => r.uf)
        .filter((v): v is string => Boolean(v))
        .sort(),
      tipos: rawTipos
        .map((r) => r.tipo)
        .filter(Boolean)
        .sort(),
    };

    return NextResponse.json({ ok: true, totalMatching, lotes, facets });
  } catch (err) {
    console.error("[GET /api/lotes]", err);
    return NextResponse.json({ ok: false, error: "Erro ao listar lotes" }, { status: 500 });
  }
}
