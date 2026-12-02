"use client";

import { useEffect, useState, useCallback } from "react";
import { RefreshCw, Sparkles, Download, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";

interface EditalItem {
  id: string;
  edle: string;
  codigoFormatado: string;
  situacaoLabel: string;
  orgao: string;
  cidade: string;
  permitePF: boolean;
  dataFimPropostas: string | null;
  totalLotes: number;
  lotesNoBanco: number;
  lotesDetalhados: number;
  lotesPendentesAnalise: number;
  ultimaSincronizacao: string;
}

export default function SyncPage() {
  const [editais, setEditais] = useState<EditalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingPortal, setSyncingPortal] = useState(false);
  const [busyEdital, setBusyEdital] = useState<string | null>(null);
  const [limiteTeste, setLimiteTeste] = useState<string>("10");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; message: string } | null>(null);

  const loadEditais = useCallback(async () => {
    try {
      const res = await fetch("/api/editais", { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setEditais(data.editais);
      }
    } catch {
      setFeedback({ type: "err", message: "Falha ao carregar editais do banco." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadEditais();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadEditais]);

  async function handleSyncPortal() {
    setSyncingPortal(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/sync/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Erro ao sincronizar portal");
      }
      setFeedback({
        type: "ok",
        message: `Portal sincronizado: ${data.editaisSincronizados} editais atualizados.`,
      });
      await loadEditais();
    } catch (err) {
      setFeedback({
        type: "err",
        message: err instanceof Error ? err.message : "Erro ao sincronizar portal",
      });
    } finally {
      setSyncingPortal(false);
    }
  }

  async function handleSyncEdital(edle: string, apenasPF: boolean, usarLimite: boolean) {
    setBusyEdital(edle);
    setFeedback(null);
    try {
      const parsedLimite = Number(limiteTeste);
      const limite = usarLimite && parsedLimite > 0 ? parsedLimite : undefined;
      const res = await fetch("/api/sync/edital", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ edle, apenasPF, limite }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Erro ao sincronizar edital");
      }
      setFeedback({
        type: "ok",
        message: `Edital ${edle}: ${data.lotesResumoAtualizados} resumos atualizados e ${data.lotesDetalhesSincronizados} lotes detalhados (${data.errosDetalhes} erros).`,
      });
      await loadEditais();
    } catch (err) {
      setFeedback({
        type: "err",
        message: err instanceof Error ? err.message : "Erro ao sincronizar edital",
      });
    } finally {
      setBusyEdital(null);
    }
  }

  async function handleAnalyzeEdital(editalId: string, edle: string) {
    setBusyEdital(edle);
    setFeedback(null);
    try {
      const parsedLimite = Number(limiteTeste);
      const limite = parsedLimite > 0 ? parsedLimite : 20;
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ editalId, limite }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Erro ao analisar pendentes");
      }
      setFeedback({
        type: "ok",
        message: `Análise do edital ${edle}: ${data.sucesso} lotes processados, ${data.erros} erros.`,
      });
      await loadEditais();
    } catch (err) {
      setFeedback({
        type: "err",
        message: err instanceof Error ? err.message : "Erro ao analisar lotes",
      });
    } finally {
      setBusyEdital(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Editais & Sincronização</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sincronize os editais públicos do SLE e execute a análise de IA/preços nos lotes detalhados.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="limite-teste" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Limite teste/lote:
            </label>
            <Input
              id="limite-teste"
              type="number"
              min={1}
              max={500}
              value={limiteTeste}
              onChange={(e) => setLimiteTeste(e.target.value)}
              className="w-20"
            />
          </div>
          <Button onClick={handleSyncPortal} disabled={syncingPortal}>
            {syncingPortal ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Atualizar Lista de Editais do Portal
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Editais no Banco ({editais.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Carregando editais...
            </div>
          ) : editais.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Nenhum edital sincronizado ainda. Clique em{" "}
              <strong>&quot;Atualizar Lista de Editais do Portal&quot;</strong> acima para começar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                    <th className="py-3 pr-4">Edital / Cidade</th>
                    <th className="py-3 pr-4">Situação</th>
                    <th className="py-3 pr-4">Fim Propostas</th>
                    <th className="py-3 pr-4">Lotes (Detalhados / Total)</th>
                    <th className="py-3 pr-4">PF</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {editais.map((ed) => {
                    const isBusy = busyEdital === ed.edle;
                    return (
                      <tr key={ed.id} className="align-middle">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {ed.codigoFormatado}
                          </div>
                          <div className="text-xs text-slate-500">
                            {ed.cidade} • {ed.orgao}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              ed.situacaoLabel.toLowerCase().includes("aberto")
                                ? "success"
                                : "secondary"
                            }
                          >
                            {ed.situacaoLabel}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                          {formatDateTime(ed.dataFimPropostas)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-xs font-medium">
                            {ed.lotesDetalhados} / {ed.totalLotes} detalhados
                          </div>
                          {ed.lotesPendentesAnalise > 0 && (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">
                              {ed.lotesPendentesAnalise} pendentes de análise
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {ed.permitePF ? (
                            <Badge variant="info">Sim (PF)</Badge>
                          ) : (
                            <Badge variant="warning">Apenas PJ</Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleSyncEdital(ed.edle, true, true)}
                              title={`Sincronizar até ${limiteTeste} lotes PF`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              Sync PF (Lote {limiteTeste})
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleSyncEdital(ed.edle, false, false)}
                            >
                              Sync Todos
                            </Button>
                            <Button
                              size="sm"
                              disabled={isBusy || ed.lotesPendentesAnalise === 0}
                              onClick={() => handleAnalyzeEdital(ed.id, ed.edle)}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Analisar ({ed.lotesPendentesAnalise})
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
