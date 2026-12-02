import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { syncEdital } from "@/services/sle-sync";

const SyncEditalBodySchema = z.object({
  edle: z.string().min(1, "edle é obrigatório"),
  apenasPF: z.boolean().optional().default(false),
  limite: z.number().int().positive().optional(),
  forcarDetalhes: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SyncEditalBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Parâmetros inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await syncEdital(parsed.data.edle, {
      apenasPF: parsed.data.apenasPF,
      limite: parsed.data.limite,
      forcarDetalhes: parsed.data.forcarDetalhes,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[POST /api/sync/edital]", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Erro ao sincronizar edital",
      },
      { status: 500 }
    );
  }
}
