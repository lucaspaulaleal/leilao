"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Clock,
  TrendingUp,
  Award,
  Loader2,
  ExternalLink,
  Star,
  CheckCircle2,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatPercent, formatDateTime, cn } from "@/lib/utils";

interface LoteSummary {
  id: string;
  numero: number;
  tipo: string;
  valorMinimo: number;
  valorAvaliacao: number | null;
  desagioOficialPct: number | null;
  permitePF: boolean;
  uf: string | null;
  detalhesSincronizados: boolean;
  resumoIa: string | null;
  valorMercadoEstimado: number | null;
  margemEstimada: number | null;
  roiPercentual: number | null;
  favorito: boolean;
  _count: { itens: number };
}

interface EditalDetailPayload {
  edital: {
    id: string;
    edle: string;
    codigoFormatado: string;
    situacaoLabel: string;
    orgao: string;
    cidade: string;
    permitePF: boolean;
    dataFimPropostas: string | null;
    dataAberturaLances: string | null;
    formaContato: string | null;
    totalLotes: number;
  };
  resumo: {
    lotesNoBanco: number;
    lotesDetalhados: number;
    lotesPF: number;
    lotesPJ: number;
    tiposBreakdown: { tipo: string; count: number }[];
    melhorPorDesagio: LoteSummary | null;
    melhorPorMargem: LoteSummary | null;
  };
  lotes: LoteSummary[];
}

export default function EditalSummaryPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [data, setData] = useState<EditalDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTipo, setSelectedTipo] = useState<string>("");

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/editais/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (json.ok) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const lotesFiltrados = useMemo(() => {
    if (!data) return [];
    if (!selectedTipo) return data.lotes;
    return data.lotes.filter((l) => l.tipo === selectedTipo);
  }, [data, selectedTipo]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-stone-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando resumo do edital...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-stone-600">Edital não encontrado.</p>
        <Link href="/sync">
          <Button variant="outline">Voltar para Editais & Sync</Button>
        </Link>
      </div>
    );
  }

  const { edital, resumo } = data;
  const melhor = resumo.melhorPorMargem ?? resumo.melhorPorDesagio;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/sync"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para Editais & Sync
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="editorial-title flex items-center gap-2 text-2xl font-bold text-stone-900 dark:text-white sm:text-3xl">
              <MapPin className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              {edital.cidade}
            </h1>
            <Badge variant="secondary">{edital.situacaoLabel}</Badge>
            <Badge variant={edital.permitePF ? "info" : "warning"}>
              {edital.permitePF ? "PF Liberado" : "Apenas PJ"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Edital <span className="font-mono font-semibold">{edital.codigoFormatado}</span> •{" "}
            {edital.orgao} •{" "}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Fim propostas: {formatDateTime(edital.dataFimPropostas)}
            </span>
          </p>
        </div>

        <Link href={`/?editalId=${edital.id}`}>
          <Button>Abrir no Radar de Oportunidades</Button>
        </Link>
      </div>

      {/* KPIs do Edital */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-stone-500">Total de Lotes</div>
            <div className="mt-1 text-2xl font-bold">{resumo.lotesNoBanco}</div>
            <div className="mt-1 text-xs text-stone-500">
              {resumo.lotesDetalhados} detalhados • {resumo.lotesPF} PF / {resumo.lotesPJ} PJ
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <Award className="h-3.5 w-3.5 text-emerald-600" />
              Maior Deságio Oficial
            </div>
            {resumo.melhorPorDesagio ? (
              <div className="mt-1">
                <Link
                  href={`/lote/${resumo.melhorPorDesagio.id}`}
                  className="text-xl font-bold text-emerald-600 hover:underline"
                >
                  Lote #{resumo.melhorPorDesagio.numero} (-
                  {formatPercent(resumo.melhorPorDesagio.desagioOficialPct)})
                </Link>
                <div className="mt-0.5 line-clamp-1 text-xs text-stone-500">
                  {resumo.melhorPorDesagio.resumoIa || resumo.melhorPorDesagio.tipo} • Lance{" "}
                  {formatCurrency(resumo.melhorPorDesagio.valorMinimo)}
                </div>
              </div>
            ) : (
              <div className="mt-1 text-sm text-stone-400">Sem dados de avaliação</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
              Item Mais Vantajoso
            </div>
            {melhor ? (
              <div className="mt-1">
                <Link
                  href={`/lote/${melhor.id}`}
                  className="text-xl font-bold text-stone-900 hover:text-amber-700 dark:text-white"
                >
                  Lote #{melhor.numero}
                </Link>
                <div className="mt-0.5 line-clamp-1 text-xs text-stone-500">
                  {melhor.margemEstimada !== null
                    ? `Margem ${formatCurrency(melhor.margemEstimada)} (${formatPercent(melhor.roiPercentual)})`
                    : `Avaliação ${formatCurrency(melhor.valorAvaliacao)} vs Lance ${formatCurrency(melhor.valorMinimo)}`}
                </div>
              </div>
            ) : (
              <div className="mt-1 text-sm text-stone-400">Sincronize os lotes</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tipos de Lotes */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Tag className="h-4 w-4 text-amber-600" />
            Tipos de Lotes no Edital ({resumo.tiposBreakdown.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedTipo("")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
              selectedTipo === ""
                ? "border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900"
                : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
            )}
          >
            Todos ({resumo.lotesNoBanco})
          </button>
          {resumo.tiposBreakdown.map((item) => (
            <button
              key={item.tipo}
              type="button"
              onClick={() =>
                setSelectedTipo((prev) => (prev === item.tipo ? "" : item.tipo))
              }
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                selectedTipo === item.tipo
                  ? "border-amber-600 bg-amber-600 text-white"
                  : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
              )}
            >
              {item.tipo} ({item.count})
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Lista de Lotes do Edital */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Lotes {selectedTipo ? `— ${selectedTipo}` : ""} ({lotesFiltrados.length})
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/90 text-xs uppercase text-stone-500 dark:border-[#232A36] dark:bg-[#191F2A]">
                <th className="py-3 pl-4 pr-3">Lote</th>
                <th className="py-3 px-3">Tipo</th>
                <th className="py-3 px-3">PF</th>
                <th className="py-3 px-3">Lance Mín.</th>
                <th className="py-3 px-3">Avaliação RFB</th>
                <th className="py-3 px-3">Deságio</th>
                <th className="py-3 px-3">Margem Est.</th>
                <th className="py-3 pl-3 pr-4 text-right">Abrir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-[#232A36]">
              {lotesFiltrados.map((lote) => (
                <tr
                  key={lote.id}
                  className="hover:bg-stone-50/70 dark:hover:bg-[#191F2A]/60"
                >
                  <td className="py-3 pl-4 pr-3 max-w-md">
                    <Link
                      href={`/lote/${lote.id}`}
                      className="flex items-center gap-1.5 font-semibold text-stone-900 hover:text-amber-700 dark:text-stone-100"
                    >
                      {lote.favorito && (
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 shrink-0" />
                      )}
                      <span className="line-clamp-1">
                        #{lote.numero} — {lote.resumoIa || lote.tipo}
                      </span>
                    </Link>
                    {lote.detalhesSincronizados && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" /> {lote._count.itens} itens
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <Badge variant="outline" className="text-[11px] whitespace-nowrap">
                      {lote.tipo}
                    </Badge>
                  </td>
                  <td className="py-3 px-3">
                    <Badge variant={lote.permitePF ? "info" : "warning"}>
                      {lote.permitePF ? "PF" : "PJ"}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 font-bold whitespace-nowrap">
                    {formatCurrency(lote.valorMinimo)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-stone-600 dark:text-stone-300">
                    {formatCurrency(lote.valorAvaliacao)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {lote.desagioOficialPct !== null ? (
                      <Badge variant="success">
                        -{formatPercent(lote.desagioOficialPct)}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap font-semibold text-emerald-600">
                    {lote.margemEstimada !== null ? formatCurrency(lote.margemEstimada) : "—"}
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                    <Link href={`/lote/${lote.id}`}>
                      <Button size="sm" variant="outline">
                        Detalhes
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
