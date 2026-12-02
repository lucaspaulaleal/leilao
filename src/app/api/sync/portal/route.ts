import { NextResponse } from "next/server";
import { syncPortal } from "@/services/sle-sync";

export async function POST() {
  try {
    const result = await syncPortal();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[POST /api/sync/portal]", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Erro ao sincronizar portal",
      },
      { status: 500 }
    );
  }
}
