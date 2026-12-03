import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const edital = await prisma.edital.findUnique({
      where: { id },
      include: {
        lotes: {
          orderBy: [{ desagioOficialPct: "desc" }, { numero: "asc" }],
          include: {
            _count: { select: { itens: true } },
          },
        },
      },
    });

    if (!edital) {
      return NextResponse.json(
        { ok: false, error: "Edital não encontrado" },
        { status: 404 }
      );
    }

    const tipoMap = new Map<string, number>();
    let lotesPF = 0;
    let lotesDetalhados = 0;

    for (const l of edital.lotes) {
      tipoMap.set(l.tipo, (tipoMap.get(l.tipo) ?? 0) + 1);
      if (l.permitePF) lotesPF++;
      if (l.detalhesSincronizados) lotesDetalhados++;
    }

    const tiposBreakdown = Array.from(tipoMap.entries())
      .map(([tipo, count]) => ({ tipo, count }))
      .sort((a, b) => b.count - a.count);

    const melhorPorDesagio =
      edital.lotes.reduce<(typeof edital.lotes)[number] | null>((best, cur) => {
        if (cur.desagioOficialPct === null) return best;
        if (!best || (best.desagioOficialPct ?? -Infinity) < cur.desagioOficialPct) {
          return cur;
        }
        return best;
      }, null) ?? null;

    const melhorPorMargem =
      edital.lotes.reduce<(typeof edital.lotes)[number] | null>((best, cur) => {
        if (cur.margemEstimada === null) return best;
        if (!best || (best.margemEstimada ?? -Infinity) < cur.margemEstimada) {
          return cur;
        }
        return best;
      }, null) ?? null;

    return NextResponse.json({
      ok: true,
      edital: {
        id: edital.id,
        edle: edital.edle,
        codigoFormatado: edital.codigoFormatado,
        situacaoLabel: edital.situacaoLabel,
        orgao: edital.orgao,
        cidade: edital.cidade,
        permitePF: edital.permitePF,
        dataInicioPropostas: edital.dataInicioPropostas,
        dataFimPropostas: edital.dataFimPropostas,
        dataAberturaLances: edital.dataAberturaLances,
        formaContato: edital.formaContato,
        totalLotes: edital.totalLotes,
      },
      resumo: {
        lotesNoBanco: edital.lotes.length,
        lotesDetalhados,
        lotesPF,
        lotesPJ: edital.lotes.length - lotesPF,
        tiposBreakdown,
        melhorPorDesagio,
        melhorPorMargem,
      },
      lotes: edital.lotes,
    });
  } catch (err) {
    console.error("[GET /api/editais/[id]]", err);
    return NextResponse.json(
      { ok: false, error: "Erro ao buscar resumo do edital" },
      { status: 500 }
    );
  }
}
