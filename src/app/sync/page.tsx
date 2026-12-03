"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  RefreshCw,
  RotateCcw,
  Sparkles,
  Download,
  Loader2,
  Search,
  Clock,
  MapPin,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import { useJobs } from "@/components/jobs-provider";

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
  const [limiteTeste, setLimiteTeste] = useState<string>("15");
  const [busca, setBusca] = useState("");

  const { busyAction, startSyncPortal, startSyncEdital, startAnalyzeEdital } = useJobs();

  const loadEditais = useCallback(async () => {
    try {
      const res = await fetch("/api/editais", { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setEditais(data.editais);
      }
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

  // Atualiza contagens na tabela quando um job termina
  useEffect(() => {
    if (!busyAction) {
      const timer = setTimeout(() => {
        void loadEditais();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [busyAction, loadEditais]);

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

  const grupos = useMemo(() => {
    const paraBaixar: EditalItem[] = [];
    const parciais: EditalItem[] = [];
    const completos: EditalItem[] = [];

    for (const ed of editaisFiltrados) {
      if (ed.lotesDetalhados === 0) {
        paraBaixar.push(ed);
      } else if (ed.totalLotes > 0 && ed.lotesDetalhados >= ed.totalLotes) {
        completos.push(ed);
      } else {
        parciais.push(ed);
      }
    }

    return [
      {
        key: "parciais",
        title: "Baixados Parcialmente",
        subtitle: "Editais com parte dos lotes detalhados — você pode continuar baixando ou analisar.",
        items: parciais,
        badgeVariant: "warning" as const,
      },
      {
        key: "para-baixar",
        title: "Para Baixar",
        subtitle: "Editais descobertos no portal que ainda não tiveram os lotes detalhados baixados.",
        items: paraBaixar,
        badgeVariant: "secondary" as const,
      },
      {
        key: "completos",
        title: "Baixados Completos",
        subtitle: "Todos os lotes deste edital já foram detalhados.",
        items: completos,
        badgeVariant: "success" as const,
      },
    ];
  }, [editaisFiltrados]);

  function renderTableSection(group: (typeof grupos)[number]) {
    if (group.items.length === 0) return null;

    return (
      <section key={group.key} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2 dark:border-[#232A36]">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                {group.title}
              </h2>
              <Badge variant={group.badgeVariant}>{group.items.length}</Badge>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {group.subtitle}
            </p>
          </div>
        </div>

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/90 text-[11px] uppercase tracking-wider text-stone-500 dark:border-[#232A36] dark:bg-[#191F2A]">
                  <th className="py-3 pl-4 pr-3">Localização</th>
                  <th className="py-3 px-3">Edital / Situação</th>
                  <th className="py-3 px-3">Fim Propostas</th>
                  <th className="py-3 px-3">Progresso</th>
                  <th className="py-3 pl-3 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-[#232A36]">
                {group.items.map((ed) => {
                  const isBusy = busyAction?.edle === ed.edle;
                  const isSyncingPf = isBusy && busyAction?.action === "sync-pf";
                  const isSyncingAll = isBusy && busyAction?.action === "sync-all";
                  const isAnalyzing = isBusy && busyAction?.action === "analyze";
                  const isReanalyzing = isBusy && busyAction?.action === "reanalyze";
                  const pct =
                    ed.totalLotes > 0
                      ? Math.min(100, Math.round((ed.lotesDetalhados / ed.totalLotes) * 100))
                      : 0;
                  const isAberto = ed.situacaoLabel.toLowerCase().includes("aberto");
                  const parsedLimite = Number(limiteTeste);
                  const limiteParam = parsedLimite > 0 ? parsedLimite : 15;

                  return (
                    <tr
                      key={ed.id}
                      className="align-middle hover:bg-stone-50/70 dark:hover:bg-[#191F2A]/60 transition-colors"
                    >
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-white">
                          <MapPin className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>{ed.cidade || "Não informada"}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                          {ed.orgao}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-mono text-xs font-semibold text-stone-800 dark:text-stone-200">
                          {ed.codigoFormatado}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge variant={isAberto ? "success" : "secondary"}>
                            {ed.situacaoLabel}
                          </Badge>
                          <Badge variant={ed.permitePF ? "info" : "warning"}>
                            {ed.permitePF ? "PF" : "Apenas PJ"}
                          </Badge>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-xs text-stone-600 dark:text-stone-300">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-stone-400" />
                          {formatDateTime(ed.dataFimPropostas)}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 min-w-[170px]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-stone-700 dark:text-stone-200">
                            {ed.lotesDetalhados}/{ed.totalLotes} ({pct}%)
                          </span>
                          {ed.lotesPendentesAnalise > 0 && (
                            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                              {ed.lotesPendentesAnalise} pend.
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3.5 pl-3 pr-4 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              startSyncEdital({
                                edle: ed.edle,
                                editalId: ed.id,
                                apenasPF: true,
                                limite: limiteParam,
                                onUpdated: loadEditais,
                              })
                            }
                          >
                            {isSyncingPf ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            {isSyncingPf ? "Baixando..." : `PF (${limiteParam})`}
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(busyAction)}
                            onClick={() =>
                              startSyncEdital({
                                edle: ed.edle,
                                editalId: ed.id,
                                apenasPF: false,
                                onUpdated: loadEditais,
                              })
                            }
                          >
                            {isSyncingAll && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {isSyncingAll ? "Baixando..." : "Todos"}
                          </Button>

                          <Button
                            size="sm"
                            disabled={Boolean(busyAction) || ed.lotesPendentesAnalise === 0}
                            onClick={() =>
                              startAnalyzeEdital({
                                editalId: ed.id,
                                edle: ed.edle,
                                resetarTodos: false,
                                totalInicialPendentes: ed.lotesPendentesAnalise,
                                onUpdated: loadEditais,
                              })
                            }
                          >
                            {isAnalyzing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            {isAnalyzing
                              ? "Analisando..."
                              : `Analisar (${ed.lotesPendentesAnalise})`}
                          </Button>

                          <Button
                            size="sm"
                            variant="outline"
                            disabled={Boolean(busyAction) || ed.lotesDetalhados === 0}
                            onClick={() =>
                              startAnalyzeEdital({
                                editalId: ed.id,
                                edle: ed.edle,
                                resetarTodos: true,
                                totalInicialPendentes: ed.lotesDetalhados,
                                onUpdated: loadEditais,
                              })
                            }
                            title="Reanalisar todos os lotes detalhados deste edital"
                          >
                            {isReanalyzing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            {isReanalyzing ? "Reanalisando..." : "Reanalisar"}
                          </Button>

                          <Link href={`/editais/${ed.id}`}>
                            <Button size="sm" variant="ghost" title="Ver resumo completo do edital">
                              <FileText className="h-3.5 w-3.5" />
                              Resumo
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
            <span className="h-px w-8 bg-amber-600" />
            Central de atualização
          </div>
          <h1 className="editorial-title text-3xl font-bold text-stone-900 dark:text-white sm:text-4xl">
            Editais & Sincronização
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Os downloads e análises continuam rodando em segundo plano mesmo se você trocar de página.
          </p>
        </div>

        <Button
          size="lg"
          onClick={() => startSyncPortal(loadEditais)}
          disabled={Boolean(busyAction)}
        >
          {busyAction?.action === "portal" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Atualizar Editais do Portal
        </Button>
      </div>

      {/* Barra de busca e limite */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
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
            className="text-xs font-medium text-stone-600 dark:text-stone-400"
          >
            Lotes PF por clique:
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

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-stone-500">
            <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
            Carregando editais...
          </CardContent>
        </Card>
      ) : editaisFiltrados.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-stone-600 dark:text-stone-300">
              Nenhum edital encontrado.
            </p>
            <Button
              onClick={() => startSyncPortal(loadEditais)}
              disabled={Boolean(busyAction)}
            >
              Atualizar Lista do Portal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {grupos.map((group) => renderTableSection(group))}
        </div>
      )}
    </div>
  );
}
