"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Star,
  AlertTriangle,
  ExternalLink,
  SlidersHorizontal,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  formatCurrency,
  formatPercent,
  formatDateTime,
  resolveSleImageUrl,
} from "@/lib/utils";

interface SleImage {
  imllNrSq?: number;
  src?: string;
  min?: string;
}

interface LoteItem {
  id: string;
  numero: number;
  tipo: string;
  valorMinimo: number;
  valorAvaliacao: number | null;
  desagioOficialPct: number | null;
  permitePF: boolean;
  uf: string | null;
  recintoPrincipal: string | null;
  nrAvisos: number;
  nrErratas: number;
  imagensJson: SleImage[];
  statusAnalise: "PENDENTE" | "PROCESSADO" | "ERRO";
  resumoIa: string | null;
  tagsRisco: string[];
  valorMercadoEstimado: number | null;
  margemEstimada: number | null;
  roiPercentual: number | null;
  favorito: boolean;
  edital: {
    id: string;
    edle: string;
    codigoFormatado: string;
    cidade: string;
    situacaoLabel: string;
    dataFimPropostas: string | null;
  };
  _count: { itens: number };
}

interface EditalOption {
  id: string;
  codigoFormatado: string;
  cidade: string;
}

export default function DashboardPage() {
  const [lotes, setLotes] = useState<LoteItem[]>([]);
  const [editais, setEditais] = useState<EditalOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [editalId, setEditalId] = useState("");
  const [uf, setUf] = useState("");
  const [tipo, setTipo] = useState("");
  const [sort, setSort] = useState("margem");
  const [apenasPF, setApenasPF] = useState(false);
  const [apenasFavoritos, setApenasFavoritos] = useState(false);
  const [ocultarRiscos, setOcultarRiscos] = useState(false);
  const [minValor, setMinValor] = useState("");
  const [maxValor, setMaxValor] = useState("");
  const [dataLimite, setDataLimite] = useState("");

  useEffect(() => {
    fetch("/api/editais", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setEditais(d.editais);
      })
      .catch(() => {});
  }, []);

  const fetchLotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (editalId) params.set("editalId", editalId);
      if (uf) params.set("uf", uf);
      if (tipo) params.set("tipo", tipo);
      if (sort) params.set("sort", sort);
      if (apenasPF) params.set("apenasPF", "true");
      if (apenasFavoritos) params.set("apenasFavoritos", "true");
      if (ocultarRiscos) params.set("ocultarRiscos", "true");
      if (minValor) params.set("minValor", minValor);
      if (maxValor) params.set("maxValor", maxValor);
      if (dataLimite) params.set("dataLimite", dataLimite);

      const res = await fetch(`/api/lotes?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.ok) {
        setLotes(data.lotes);
      }
    } finally {
      setLoading(false);
    }
  }, [
    q,
    editalId,
    uf,
    tipo,
    sort,
    apenasPF,
    apenasFavoritos,
    ocultarRiscos,
    minValor,
    maxValor,
    dataLimite,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLotes();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchLotes]);

  async function toggleFavorite(lote: LoteItem) {
    const nextValue = !lote.favorito;
    setLotes((prev) =>
      prev.map((item) =>
        item.id === lote.id ? { ...item, favorito: nextValue } : item
      )
    );
    await fetch(`/api/lotes/${lote.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorito: nextValue }),
    });
  }

  const ufsDisponiveis = Array.from(
    new Set(lotes.map((l) => l.uf).filter((v): v is string => Boolean(v)))
  ).sort();
  const tiposDisponiveis = Array.from(
    new Set(lotes.map((l) => l.tipo).filter(Boolean))
  ).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Melhores Lotes da Receita Federal
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Compare lance mínimo, avaliação oficial e estimativa de mercado para encontrar oportunidades.
          </p>
        </div>
        <Link href="/sync">
          <Button variant="outline">Ir para Sincronização</Button>
        </Link>
      </div>

      {/* Painel de Filtros */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filtros & Ordenação
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Buscar produto, marca, cidade..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-8"
              />
            </div>

            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="margem">Ordenar: Maior Margem Estimada</option>
              <option value="roi">Ordenar: Maior ROI %</option>
              <option value="desagio">Ordenar: Maior Deságio Oficial</option>
              <option value="menor_lance">Ordenar: Menor Lance Mínimo</option>
              <option value="encerramento">Ordenar: Próximo do Encerramento</option>
            </Select>

            <Select value={editalId} onChange={(e) => setEditalId(e.target.value)}>
              <option value="">Todos os Editais</option>
              {editais.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.codigoFormatado} ({ed.cidade})
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-2 gap-2">
              <Select value={uf} onChange={(e) => setUf(e.target.value)}>
                <option value="">UF: Todas</option>
                {ufsDisponiveis.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </Select>

              <Select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="">Tipo: Todos</option>
                {tiposDisponiveis.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6 items-center">
            <Input
              type="number"
              placeholder="Lance mín. (R$)"
              value={minValor}
              onChange={(e) => setMinValor(e.target.value)}
            />
            <Input
              type="number"
              placeholder="Lance máx. (R$)"
              value={maxValor}
              onChange={(e) => setMaxValor(e.target.value)}
            />
            <Input
              type="date"
              title="Data limite de propostas"
              value={dataLimite}
              onChange={(e) => setDataLimite(e.target.value)}
            />

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={apenasPF}
                onChange={(e) => setApenasPF(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Apenas PF
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={apenasFavoritos}
                onChange={(e) => setApenasFavoritos(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Apenas Favoritos
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={ocultarRiscos}
                onChange={(e) => setOcultarRiscos(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Ocultar Sucata/Avariado
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Grid de Lotes */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Carregando lotes...
        </div>
      ) : lotes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <p className="text-slate-600 dark:text-slate-300">
              Nenhum lote encontrado com os filtros atuais.
            </p>
            <Link href="/sync">
              <Button>Sincronizar Editais no Painel</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lotes.map((lote) => {
            const firstImg = Array.isArray(lote.imagensJson) ? lote.imagensJson[0] : null;
            const thumbUrl = resolveSleImageUrl(firstImg?.min || firstImg?.src);

            return (
              <Card key={lote.id} className="flex flex-col overflow-hidden">
                <div className="relative h-44 w-full bg-slate-100 dark:bg-slate-800">
                  {thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbUrl}
                      alt={`Lote ${lote.numero}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Sem imagem
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleFavorite(lote)}
                    aria-label="Favoritar lote"
                    className="absolute right-2.5 top-2.5 rounded-full bg-white/90 p-1.5 shadow hover:bg-white dark:bg-slate-900/90"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        lote.favorito
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-500"
                      }`}
                    />
                  </button>

                  <div className="absolute bottom-2 left-2 flex flex-wrap gap-1">
                    <Badge variant={lote.permitePF ? "info" : "warning"}>
                      {lote.permitePF ? "PF" : "Apenas PJ"}
                    </Badge>
                    {lote.uf && <Badge variant="secondary">{lote.uf}</Badge>}
                    {(lote.nrAvisos > 0 || lote.nrErratas > 0) && (
                      <Badge variant="destructive">
                        {lote.nrAvisos + lote.nrErratas} aviso(s)
                      </Badge>
                    )}
                  </div>
                </div>

                <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Edital {lote.edital.codigoFormatado} • Lote #{lote.numero}
                      </span>
                      <span>{lote._count.itens} itens</span>
                    </div>

                    <h2 className="line-clamp-2 font-semibold text-slate-900 dark:text-slate-100">
                      {lote.resumoIa || `${lote.tipo} — ${lote.edital.cidade}`}
                    </h2>

                    {lote.tagsRisco.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {lote.tagsRisco.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-[10px]">
                            <AlertTriangle className="mr-1 h-2.5 w-2.5 text-amber-500" />
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-500">Lance Mínimo</span>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatCurrency(lote.valorMinimo)}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Avaliação RFB</span>
                        <div className="font-semibold">
                          {formatCurrency(lote.valorAvaliacao)}{" "}
                          {lote.desagioOficialPct !== null && (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              (-{formatPercent(lote.desagioOficialPct)})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                      <div>
                        <span className="text-slate-500">Mercado Est.</span>
                        <div className="font-semibold">
                          {formatCurrency(lote.valorMercadoEstimado)}
                        </div>
                      </div>
                      <div>
                        <span className="flex items-center gap-1 text-slate-500">
                          <TrendingUp className="h-3 w-3" /> Margem / ROI
                        </span>
                        <div
                          className={`font-bold ${
                            (lote.margemEstimada ?? 0) > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {formatCurrency(lote.margemEstimada)}{" "}
                          {lote.roiPercentual !== null && (
                            <span>({formatPercent(lote.roiPercentual)})</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-500">
                        Fim: {formatDateTime(lote.edital.dataFimPropostas)}
                      </span>
                      <Link href={`/lote/${lote.id}`}>
                        <Button size="sm" variant="outline">
                          Detalhes
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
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
