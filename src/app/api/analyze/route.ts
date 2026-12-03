import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { analyzeLote, analyzePendingLotes } from "@/services/ai-analyzer";

const AnalyzeBodySchema = z.object({
  loteId: z.string().optional(),
  editalId: z.string().optional(),
  limite: z.number().int().positive().max(100).optional().default(20),
  resetar: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = AnalyzeBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Parâmetros inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.resetar && parsed.data.editalId) {
      const updated = await prisma.lote.updateMany({
        where: {
          editalId: parsed.data.editalId,
          detalhesSincronizados: true,
        },
        data: { statusAnalise: "PENDENTE" },
      });
      return NextResponse.json({ ok: true, resetados: updated.count });
    }

    if (parsed.data.loteId) {
      const result = await analyzeLote(parsed.data.loteId);
      return NextResponse.json({ ok: result.status === "PROCESSADO", ...result });
    }

    const batch = await analyzePendingLotes({
      editalId: parsed.data.editalId,
      limite: parsed.data.limite,
    });
    return NextResponse.json({ ok: true, ...batch });
  } catch (err) {
    console.error("[POST /api/analyze]", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Erro ao analisar lotes",
      },
      { status: 500 }
    );
  }
}
