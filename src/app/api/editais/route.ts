import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const editais = await prisma.edital.findMany({
      orderBy: [{ dataFimPropostas: "asc" }, { ultimaSincronizacao: "desc" }],
      include: {
        _count: {
          select: { lotes: true },
        },
      },
    });

    // Contagem de pendentes por edital para exibir no painel /sync
    const pendentesPorEdital = await prisma.lote.groupBy({
      by: ["editalId"],
      where: { detalhesSincronizados: true, statusAnalise: "PENDENTE" },
      _count: { id: true },
    });
    const pendentesMap = new Map(
      pendentesPorEdital.map((p) => [p.editalId, p._count.id])
    );

    const sincronizadosPorEdital = await prisma.lote.groupBy({
      by: ["editalId"],
      where: { detalhesSincronizados: true },
      _count: { id: true },
    });
    const sincronizadosMap = new Map(
      sincronizadosPorEdital.map((s) => [s.editalId, s._count.id])
    );

    const payload = editais.map((e) => ({
      ...e,
      lotesNoBanco: e._count.lotes,
      lotesDetalhados: sincronizadosMap.get(e.id) ?? 0,
      lotesPendentesAnalise: pendentesMap.get(e.id) ?? 0,
    }));

    return NextResponse.json({ ok: true, editais: payload });
  } catch (err) {
    console.error("[GET /api/editais]", err);
    return NextResponse.json({ ok: false, error: "Erro ao listar editais" }, { status: 500 });
  }
}
