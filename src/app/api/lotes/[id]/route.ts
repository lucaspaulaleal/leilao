import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const PatchLoteSchema = z.object({
  favorito: z.boolean().optional(),
  notasPessoais: z.string().nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lote = await prisma.lote.findUnique({
      where: { id },
      include: {
        edital: true,
        itens: true,
      },
    });
    if (!lote) {
      return NextResponse.json({ ok: false, error: "Lote não encontrado" }, { status: 404 });
    }

    const [prev, next] = await Promise.all([
      prisma.lote.findFirst({
        where: { editalId: lote.editalId, numero: { lt: lote.numero } },
        orderBy: { numero: "desc" },
        select: { id: true, numero: true },
      }),
      prisma.lote.findFirst({
        where: { editalId: lote.editalId, numero: { gt: lote.numero } },
        orderBy: { numero: "asc" },
        select: { id: true, numero: true },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      lote,
      neighbors: {
        prevId: prev?.id ?? null,
        prevNumero: prev?.numero ?? null,
        nextId: next?.id ?? null,
        nextNumero: next?.numero ?? null,
      },
    });
  } catch (err) {
    console.error("[GET /api/lotes/[id]]", err);
    return NextResponse.json({ ok: false, error: "Erro ao buscar lote" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = PatchLoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Dados inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.lote.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Lote não encontrado" }, { status: 404 });
    }

    const updated = await prisma.lote.update({
      where: { id },
      data: {
        ...(parsed.data.favorito !== undefined ? { favorito: parsed.data.favorito } : {}),
        ...(parsed.data.notasPessoais !== undefined
          ? { notasPessoais: parsed.data.notasPessoais }
          : {}),
      },
    });

    return NextResponse.json({ ok: true, lote: updated });
  } catch (err) {
    console.error("[PATCH /api/lotes/[id]]", err);
    return NextResponse.json({ ok: false, error: "Erro ao atualizar lote" }, { status: 500 });
  }
}
