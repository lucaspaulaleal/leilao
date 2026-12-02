"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Sparkles,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Search,
  Clock,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
  const [limiteTeste, setLimiteTeste] = useState<string>("15");
  const [busca, setBusca] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    message: string;
    editalId?: string;
  } | null>(null);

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
        message: `Portal atualizado: ${data.editaisSincronizados} editais encontrados.`,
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

  async function handleSyncEdital(
    edle: string,
    editalId: string,
    apenasPF: boolean,
    usarLimite: boolean
  ) {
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
        editalId,
        message: `Edital ${edle} sincronizado: ${data.lotesResumoAtualizados} resumos salvos e ${data.lotesDetalhesSincronizados} lotes detalhados (${data.errosDetalhes} erros).`,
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
        editalId,
        message: `Análise do edital ${edle} concluída: ${data.sucesso} lotes processados (${data.erros} erros).`,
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

  const editaisFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return editais;
    return editais.filter(
      (e) =>
        e.cidade.toLowerCase().includes(q) ||
        e.codigoFormatado.toLowerCase().includes(q) ||
        e.situacaoLabel.toLowerCase().includes(q) ||
        e.orgao.toLowerCase().includes(q)
    );
  }, [editais, busca]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Editais & Sincronização
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Busque editais da Receita Federal, baixe os lotes e rode a análise antes de explorar o ranking.
          </p>
        </div>

        <Button size="lg" onClick={handleSyncPortal} disabled={syncingPortal}>
          {syncingPortal ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          1. Atualizar Lista do Portal
        </Button>
      </div>

      {/* Passo a passo visual */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="border-slate-200/80 bg-white/80">
          <CardContent className="p-4 flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-slate-100 dark:text-slate-900">
              1
            </span>
            <div>
              <div className="text-sm font-semibold">Atualize o Portal</div>
              <p className="text-xs text-slate-500">
                Descobre os editais abertos e próximos sem custo.
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80 bg-white/80">
          <CardContent className="p-4 flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-slate-100 dark:text-slate-900">
              2
            </span>
            <div>
              <div className="text-sm font-semibold">Baixe os Lotes</div>
              <p className="text-xs text-slate-500">
                Escolha um edital e sincronize os itens (use o limite para testar rápido).
              </p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80 bg-white/80">
          <CardContent className="p-4 flex items-start gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white dark:bg-slate-100 dark:text-slate-900">
              3
            </span>
            <div>
              <div className="text-sm font-semibold">Analise & Compare</div>
              <p className="text-xs text-slate-500">
                Limpe nomes, sinalize riscos e veja os melhores no Dashboard.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          {feedback.editalId && (
            <Link href={`/?editalId=${feedback.editalId}`}>
              <Button size="sm" variant="outline" className="bg-white">
                Ver Lotes deste Edital
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}
        </div>
      )}

      {/* Barra de controle da lista */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Filtrar editais por cidade, código ou situação..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="limite-teste"
            className="text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Lotes por loteamento (teste):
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
      </div>

      {/* Lista em Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-3">
                <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-8 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : editaisFiltrados.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-slate-600 dark:text-slate-300">
              Nenhum edital encontrado.
            </p>
            <Button onClick={handleSyncPortal} disabled={syncingPortal}>
              Atualizar Lista do Portal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {editaisFiltrados.map((ed) => {
            const isBusy = busyEdital === ed.edle;
            const pct =
              ed.totalLotes > 0
                ? Math.min(100, Math.round((ed.lotesDetalhados / ed.totalLotes) * 100))
                : 0;
            const isAberto = ed.situacaoLabel.toLowerCase().includes("aberto");

            return (
              <Card
                key={ed.id}
                className="border-slate-200/90 transition-shadow hover:shadow-md dark:border-slate-800"
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          {ed.codigoFormatado}
                        </h2>
                        <Badge variant={isAberto ? "success" : "secondary"}>
                          {ed.situacaoLabel}
                        </Badge>
                        <Badge variant={ed.permitePF ? "info" : "warning"}>
                          {ed.permitePF ? "PF Liberado" : "Apenas PJ"}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                          <MapPin className="h-3.5 w-3.5" />
                          {ed.cidade}
                        </span>
                        <span>• {ed.orgao}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Fim: {formatDateTime(ed.dataFimPropostas)}
                        </span>
                      </div>
                    </div>

                    {ed.lotesNoBanco > 0 && (
                      <Link href={`/?editalId=${ed.id}`}>
                        <Button size="sm" variant="ghost" className="text-xs">
                          Ver Lotes
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    )}
                  </div>

                  {/* Barra de progresso */}
                  <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Detalhes: {ed.lotesDetalhados} de {ed.totalLotes} lotes ({pct}%)
                      </span>
                      {ed.lotesPendentesAnalise > 0 ? (
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {ed.lotesPendentesAnalise} aguardando análise
                        </span>
                      ) : ed.lotesDetalhados > 0 ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Analisados
                        </span>
                      ) : null}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => handleSyncEdital(ed.edle, ed.id, true, true)}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      Baixar PF ({limiteTeste})
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => handleSyncEdital(ed.edle, ed.id, false, false)}
                    >
                      Baixar Todos ({ed.totalLotes})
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
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
