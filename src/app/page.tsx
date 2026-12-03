"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Search,
  Star,
  AlertTriangle,
  ExternalLink,
  SlidersHorizontal,
  TrendingUp,
  LayoutGrid,
  List,
  X,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  Clock,
  Tag,
  ChevronDown,
  Check,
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
  detectRepeatedImageHashes,
  pickCoverImageIndex,
  cn,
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
  detalhesSincronizados: boolean;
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
  situacaoLabel: string;
  permitePF: boolean;
  dataFimPropostas: string | null;
  totalLotes: number;
  lotesNoBanco: number;
  lotesDetalhados: number;
}

export default function DashboardPage() {
  const [lotes, setLotes] = useState<LoteItem[]>([]);
  const [ufsDisponiveis, setUfsDisponiveis] = useState<string[]>([]);
  const [tiposDisponiveis, setTiposDisponiveis] = useState<string[]>([]);
  const [editais, setEditais] = useState<EditalOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtersHydrated, setFiltersHydrated] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [q, setQ] = useState("");
  const [editalId, setEditalId] = useState("");
  const [uf, setUf] = useState("");
  const [tiposSelecionados, setTiposSelecionados] = useState<string[]>([]);
  const [tipoDropdownOpen, setTipoDropdownOpen] = useState(false);
  const tipoDropdownRef = useRef<HTMLDivElement | null>(null);
  const [sort, setSort] = useState("desagio");
  const [apenasPF, setApenasPF] = useState(false);
  const [apenasFavoritos, setApenasFavoritos] = useState(false);
  const [ocultarRiscos, setOcultarRiscos] = useState(false);
  const [apenasDetalhados, setApenasDetalhados] = useState(false);
  const [desagio70, setDesagio70] = useState(false);
  const [minValor, setMinValor] = useState("");
  const [maxValor, setMaxValor] = useState("");
  const [dataLimite, setDataLimite] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      if (typeof window !== "undefined") {
        try {
          const saved = window.sessionStorage.getItem("bom-leilao-filters-v1");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (typeof parsed.q === "string") setQ(parsed.q);
            if (typeof parsed.editalId === "string") setEditalId(parsed.editalId);
            if (typeof parsed.uf === "string") setUf(parsed.uf);
            if (Array.isArray(parsed.tiposSelecionados)) {
              setTiposSelecionados(
                parsed.tiposSelecionados.filter((v: unknown): v is string => typeof v === "string")
              );
            } else if (typeof parsed.tipo === "string" && parsed.tipo) {
              setTiposSelecionados([parsed.tipo]);
            }
            if (typeof parsed.sort === "string") setSort(parsed.sort);
            if (typeof parsed.apenasPF === "boolean") setApenasPF(parsed.apenasPF);
            if (typeof parsed.apenasFavoritos === "boolean") setApenasFavoritos(parsed.apenasFavoritos);
            if (typeof parsed.ocultarRiscos === "boolean") setOcultarRiscos(parsed.ocultarRiscos);
            if (typeof parsed.apenasDetalhados === "boolean") setApenasDetalhados(parsed.apenasDetalhados);
            if (typeof parsed.desagio70 === "boolean") setDesagio70(parsed.desagio70);
            if (typeof parsed.minValor === "string") setMinValor(parsed.minValor);
            if (typeof parsed.maxValor === "string") setMaxValor(parsed.maxValor);
            if (typeof parsed.dataLimite === "string") setDataLimite(parsed.dataLimite);
            if (parsed.viewMode === "cards" || parsed.viewMode === "table") {
              setViewMode(parsed.viewMode);
            }
          }
        } catch {
          // ignore malformed storage
        }
        const sp = new URLSearchParams(window.location.search);
        const initialEdital = sp.get("editalId");
        if (initialEdital) {
          setEditalId(initialEdital);
        }
        setFiltersHydrated(true);
      }
    }, 0);
    fetch("/api/editais", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setEditais(d.editais);
      })
      .catch(() => {});
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        tipoDropdownRef.current &&
        !tipoDropdownRef.current.contains(e.target as Node)
      ) {
        setTipoDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!filtersHydrated || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        "bom-leilao-filters-v1",
        JSON.stringify({
          q,
          editalId,
          uf,
          tiposSelecionados,
          sort,
          apenasPF,
          apenasFavoritos,
          ocultarRiscos,
          apenasDetalhados,
          desagio70,
          minValor,
          maxValor,
          dataLimite,
          viewMode,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    filtersHydrated,
    q,
    editalId,
    uf,
    tiposSelecionados,
    sort,
    apenasPF,
    apenasFavoritos,
    ocultarRiscos,
    apenasDetalhados,
    desagio70,
    minValor,
    maxValor,
    dataLimite,
    viewMode,
  ]);

  const fetchLotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (editalId) params.set("editalId", editalId);
      if (uf) params.set("uf", uf);
      for (const t of tiposSelecionados) {
        params.append("tipo", t);
      }
      if (sort) params.set("sort", sort);
      if (apenasPF) params.set("apenasPF", "true");
      if (apenasFavoritos) params.set("apenasFavoritos", "true");
      if (ocultarRiscos) params.set("ocultarRiscos", "true");
      if (apenasDetalhados) params.set("apenasDetalhados", "true");
      if (desagio70) params.set("minDesagio", "70");
      if (minValor) params.set("minValor", minValor);
      if (maxValor) params.set("maxValor", maxValor);
      if (dataLimite) params.set("dataLimite", dataLimite);

      const res = await fetch(`/api/lotes?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.ok) {
        setLotes(data.lotes);
        if (data.facets) {
          setUfsDisponiveis(data.facets.ufs ?? []);
          setTiposDisponiveis(data.facets.tipos ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [
    q,
    editalId,
    uf,
    tiposSelecionados,
    sort,
    apenasPF,
    apenasFavoritos,
    ocultarRiscos,
    apenasDetalhados,
    desagio70,
    minValor,
    maxValor,
    dataLimite,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLotes();
    }, 180);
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

  function clearAllFilters() {
    setQ("");
    setEditalId("");
    setUf("");
    setTiposSelecionados([]);
    setApenasPF(false);
    setApenasFavoritos(false);
    setOcultarRiscos(false);
    setApenasDetalhados(false);
    setDesagio70(false);
    setMinValor("");
    setMaxValor("");
    setDataLimite("");
  }

  const hasActiveFilters = Boolean(
    q ||
      editalId ||
      uf ||
      tiposSelecionados.length > 0 ||
      apenasPF ||
      apenasFavoritos ||
      ocultarRiscos ||
      apenasDetalhados ||
      desagio70 ||
      minValor ||
      maxValor ||
      dataLimite
  );

  const stats = useMemo(() => {
    const total = lotes.length;
    const pfCount = lotes.filter((l) => l.permitePF).length;
    const favCount = lotes.filter((l) => l.favorito).length;
    const maxDesagio = lotes.reduce(
      (max, l) => (l.desagioOficialPct && l.desagioOficialPct > max ? l.desagioOficialPct : max),
      0
    );
    const minLance =
      lotes.length > 0
        ? lotes.reduce((min, l) => (l.valorMinimo < min ? l.valorMinimo : min), lotes[0].valorMinimo)
        : 0;
    return { total, pfCount, favCount, maxDesagio, minLance };
  }, [lotes]);

  const repeatedImageHashes = useMemo(
    () => detectRepeatedImageHashes(lotes),
    [lotes]
  );

  return (
    <div className="space-y-6">
      {/* Header + KPIs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
            <span className="h-px w-8 bg-amber-600" />
            Curadoria financeira
          </div>
          <h1 className="editorial-title text-3xl font-bold text-stone-900 dark:text-white sm:text-4xl">
            Oportunidades em destaque
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Compare lance mínimo, avaliação oficial da Receita e margem estimada em um só lugar.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "cards"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                viewMode === "table"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              )}
            >
              <List className="h-3.5 w-3.5" />
              Tabela
            </button>
          </div>
          <Link href="/sync">
            <Button size="sm">Sincronizar Editais</Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Lotes Listados</div>
            <div className="mt-1 text-2xl font-bold">{stats.total}</div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {stats.pfCount} liberados para PF
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Maior Deságio</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.maxDesagio > 0 ? `-${formatPercent(stats.maxDesagio)}` : "—"}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Abaixo da avaliação RFB
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Menor Lance</div>
            <div className="mt-1 text-2xl font-bold">
              {stats.total > 0 ? formatCurrency(stats.minLance) : "—"}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Entrada mínima na seleção
            </div>
          </CardContent>
        </Card>
        <Link href="/favoritos" className="block group">
          <Card className="border-slate-200/80 transition-all group-hover:border-amber-400 group-hover:shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Favoritos</span>
                <span className="text-[11px] font-semibold text-amber-700 group-hover:underline dark:text-amber-400">
                  Ver todos →
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-2xl font-bold">
                <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                {stats.favCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Lotes salvos por você
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Lista rápida de Editais */}
      {editais.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
              Editais ({editais.length})
            </h2>
            {editalId && (
              <button
                type="button"
                onClick={() => setEditalId("")}
                className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer dark:text-amber-400"
              >
                Mostrar todos os editais
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {editais.map((ed) => {
              const isSelected = editalId === ed.id;
              return (
                <div
                  key={ed.id}
                  onClick={() => setEditalId(isSelected ? "" : ed.id)}
                  className={cn(
                    "group cursor-pointer rounded-xl border p-3.5 transition-all",
                    isSelected
                      ? "border-amber-600 bg-amber-50/70 shadow-sm dark:border-amber-500 dark:bg-amber-950/30"
                      : "border-stone-200 bg-white hover:border-stone-300 hover:shadow-xs dark:border-[#232A36] dark:bg-[#141922] dark:hover:border-stone-700"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-stone-900 dark:text-white">
                        {ed.cidade || ed.codigoFormatado}
                      </div>
                      <div className="truncate font-mono text-[11px] text-stone-500 dark:text-stone-400">
                        {ed.codigoFormatado}
                      </div>
                    </div>
                    <Badge variant={ed.permitePF ? "info" : "warning"} className="shrink-0">
                      {ed.permitePF ? "PF" : "PJ"}
                    </Badge>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span>
                      {ed.lotesNoBanco > 0
                        ? `${ed.lotesNoBanco} lotes (${ed.lotesDetalhados} det.)`
                        : `${ed.totalLotes} lotes`}
                    </span>
                    <Link
                      href={`/editais/${ed.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold text-amber-700 hover:underline dark:text-amber-400"
                    >
                      Resumo →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Barra de Busca + Filtros Rápidos */}
      <Card className="border-slate-200/80">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-4">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Buscar produto, marca, cidade..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9 h-10"
              />
            </div>

            <Select
              value={editalId}
              onChange={(e) => setEditalId(e.target.value)}
              className="md:col-span-3 h-10"
            >
              <option value="">Edital: Todos</option>
              {editais.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.cidade} — {ed.codigoFormatado}
                </option>
              ))}
            </Select>

            <div ref={tipoDropdownRef} className="relative md:col-span-2">
              <button
                type="button"
                onClick={() => setTipoDropdownOpen((v) => !v)}
                className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-stone-300 bg-white px-3 text-sm text-stone-800 shadow-xs transition-colors hover:bg-stone-50 dark:border-[#232A36] dark:bg-[#141922] dark:text-stone-100 dark:hover:bg-[#191F2A] cursor-pointer"
              >
                <span className="truncate">
                  {tiposSelecionados.length === 0
                    ? "Tipo: Todos"
                    : tiposSelecionados.length === 1
                      ? tiposSelecionados[0]
                      : `Tipos (${tiposSelecionados.length})`}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
              </button>

              {tipoDropdownOpen && (
                <div className="absolute left-0 z-30 mt-1.5 w-64 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg dark:border-[#232A36] dark:bg-[#141922]">
                  <div className="flex items-center justify-between border-b border-stone-100 px-2.5 py-1.5 text-xs dark:border-[#232A36]">
                    <span className="font-semibold text-stone-600 dark:text-stone-300">
                      Selecionar tipos
                    </span>
                    {tiposSelecionados.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTiposSelecionados([])}
                        className="font-medium text-amber-700 hover:underline cursor-pointer dark:text-amber-400"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto py-1">
                    {tiposDisponiveis.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-stone-400">
                        Nenhum tipo disponível
                      </div>
                    ) : (
                      tiposDisponiveis.map((t) => {
                        const checked = tiposSelecionados.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() =>
                              setTiposSelecionados((prev) =>
                                prev.includes(t)
                                  ? prev.filter((item) => item !== t)
                                  : [...prev, t]
                              )
                            }
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-[#191F2A] cursor-pointer"
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                                checked
                                  ? "border-amber-600 bg-amber-600 text-white"
                                  : "border-stone-300 dark:border-stone-600"
                              )}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <span className="truncate">{t}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 md:col-span-3 md:justify-end">
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="flex-1 min-w-0 h-10"
              >
                <option value="desagio">Ordenar: Maior Deságio</option>
                <option value="margem">Ordenar: Maior Margem</option>
                <option value="roi">Ordenar: Maior ROI %</option>
                <option value="menor_lance">Ordenar: Menor Lance</option>
                <option value="encerramento">Ordenar: Encerra Primeiro</option>
              </Select>

              <Button
                type="button"
                variant={showAdvanced ? "default" : "outline"}
                className="h-10 shrink-0"
                onClick={() => setShowAdvanced((v) => !v)}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Mais
              </Button>
            </div>
          </div>

          {/* Chips Rápidos */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setApenasPF((v) => !v)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors border cursor-pointer",
                apenasPF
                  ? "border-amber-600 bg-amber-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              Apenas Pessoa Física (PF)
            </button>
            <button
              type="button"
              onClick={() => setDesagio70((v) => !v)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors border cursor-pointer",
                desagio70
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              Deságio ≥ 70%
            </button>
            <button
              type="button"
              onClick={() => setApenasDetalhados((v) => !v)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors border cursor-pointer",
                apenasDetalhados
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              Somente Detalhados
            </button>
            <button
              type="button"
              onClick={() => setOcultarRiscos((v) => !v)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors border cursor-pointer",
                ocultarRiscos
                  ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              Ocultar Sucata/Avariado
            </button>
            <button
              type="button"
              onClick={() => setApenasFavoritos((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors border cursor-pointer",
                apenasFavoritos
                  ? "border-amber-500 bg-amber-500 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              )}
            >
              <Star className="h-3 w-3" />
              Favoritos
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <X className="h-3 w-3" />
                Limpar filtros
              </button>
            )}
          </div>

          {/* Filtros Avançados Colapsáveis */}
          {showAdvanced && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800">
              <Select value={uf} onChange={(e) => setUf(e.target.value)}>
                <option value="">UF: Todas</option>
                {ufsDisponiveis.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </Select>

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

              <div className="flex items-center gap-2 lg:col-span-2">
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  Encerra até:
                </span>
                <Input
                  type="date"
                  value={dataLimite}
                  onChange={(e) => setDataLimite(e.target.value)}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conteúdo: Skeleton / Vazio / Cards / Tabela */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <div className="h-44 w-full animate-pulse bg-slate-200 dark:bg-slate-800" />
              <CardContent className="p-4 space-y-3">
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-5 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-16 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : lotes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <p className="text-base font-medium text-slate-700 dark:text-slate-300">
              Nenhum lote encontrado com os filtros atuais.
            </p>
            <p className="text-sm text-slate-500">
              Tente limpar os filtros ou sincronizar novos editais no painel de sincronização.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              {hasActiveFilters && (
                <Button variant="outline" onClick={clearAllFilters}>
                  Limpar Filtros
                </Button>
              )}
              <Link href="/sync">
                <Button>Ir para Editais & Sync</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : viewMode === "table" ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                  <th className="py-3 pl-4 pr-2">Fav</th>
                  <th className="py-3 px-3">Lote / Produto</th>
                  <th className="py-3 px-3">Tipo</th>
                  <th className="py-3 px-3">Local</th>
                  <th className="py-3 px-3">Lance Mín.</th>
                  <th className="py-3 px-3">Avaliação RFB</th>
                  <th className="py-3 px-3">Deságio</th>
                  <th className="py-3 px-3">Margem Est.</th>
                  <th className="py-3 pl-3 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lotes.map((lote) => {
                  const officialSleUrl = `https://www25.receita.fazenda.gov.br/sle-sociedade/portal/edital/${lote.edital.edle}/lote/${lote.numero}`;
                  return (
                    <tr
                      key={lote.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pl-4 pr-2">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(lote)}
                          className="p-1 cursor-pointer"
                          aria-label="Favoritar"
                        >
                          <Star
                            className={cn(
                              "h-4 w-4",
                              lote.favorito
                                ? "fill-amber-400 text-amber-500"
                                : "text-slate-400 hover:text-amber-500"
                            )}
                          />
                        </button>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <Link
                          href={`/lote/${lote.id}`}
                          className="font-semibold text-slate-900 hover:text-amber-700 dark:text-slate-100 dark:hover:text-amber-400 line-clamp-1"
                        >
                          #{lote.numero} — {lote.resumoIa || lote.tipo}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          <span>{lote.edital.codigoFormatado}</span>
                          <span>•</span>
                          <span className={lote.permitePF ? "text-emerald-700 font-medium" : "text-amber-700 font-medium"}>
                            {lote.permitePF ? "PF" : "Apenas PJ"}
                          </span>
                          {lote.detalhesSincronizados && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600">
                              • <CheckCircle2 className="h-3 w-3" /> {lote._count.itens} itens
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="outline" className="text-[11px] font-medium whitespace-nowrap">
                          {lote.tipo}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        <div>{lote.edital.cidade}</div>
                        {lote.uf && <span className="text-[11px] text-slate-400">{lote.uf}</span>}
                      </td>
                      <td className="py-3 px-3 font-bold whitespace-nowrap">
                        {formatCurrency(lote.valorMinimo)}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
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
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/lote/${lote.id}`}>
                            <Button size="sm" variant="outline">
                              Detalhes
                            </Button>
                          </Link>
                          <a
                            href={officialSleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir no SLE Oficial"
                          >
                            <Button size="icon" variant="ghost">
                              <ArrowUpRight className="h-4 w-4" />
                            </Button>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {lotes.map((lote) => {
            const imgs = Array.isArray(lote.imagensJson) ? lote.imagensJson : [];
            const coverIdx = pickCoverImageIndex(imgs, repeatedImageHashes);
            const firstImg = imgs[coverIdx] ?? null;
            const thumbUrl = resolveSleImageUrl(firstImg?.min || firstImg?.src);
            const economiaOficial =
              lote.valorAvaliacao && lote.valorAvaliacao > lote.valorMinimo
                ? lote.valorAvaliacao - lote.valorMinimo
                : null;
            const officialSleUrl = `https://www25.receita.fazenda.gov.br/sle-sociedade/portal/edital/${lote.edital.edle}/lote/${lote.numero}`;

            return (
              <Card
                key={lote.id}
                className="group flex flex-col overflow-hidden border-slate-200/90 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800"
              >
                {thumbUrl ? (
                  <div className="relative h-48 w-full overflow-hidden bg-stone-100 dark:bg-[#1B222D]">
                    <Link href={`/lote/${lote.id}`} className="block h-full w-full">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbUrl}
                        alt={`Lote ${lote.numero}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </Link>
                    {lote.desagioOficialPct !== null && lote.desagioOficialPct > 0 && (
                      <div className="absolute left-3 top-3 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm">
                        -{formatPercent(lote.desagioOficialPct)} deságio
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleFavorite(lote)}
                      aria-label={lote.favorito ? "Remover dos favoritos" : "Favoritar lote"}
                      className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/95 text-stone-500 shadow-md transition-transform hover:scale-105 hover:text-amber-600 dark:border-[#303847] dark:bg-[#141922]/95 cursor-pointer"
                    >
                      <Star
                        className={cn(
                          "h-[18px] w-[18px]",
                          lote.favorito ? "fill-amber-400 text-amber-600" : ""
                        )}
                      />
                    </button>

                    <div className="absolute bottom-2.5 left-2.5 flex flex-wrap gap-1.5">
                      <Badge variant={lote.permitePF ? "info" : "warning"} className="shadow-xs">
                        {lote.permitePF ? "PF" : "Apenas PJ"}
                      </Badge>
                      {lote.uf && (
                        <Badge variant="secondary" className="bg-white/95 text-slate-800 shadow-xs">
                          {lote.uf}
                        </Badge>
                      )}
                      {(lote.nrAvisos > 0 || lote.nrErratas > 0) && (
                        <Badge variant="destructive" className="shadow-xs">
                          {lote.nrAvisos + lote.nrErratas} aviso(s)
                        </Badge>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-b border-stone-100 bg-stone-50/80 px-4 py-2.5 dark:border-[#232A36] dark:bg-[#191F2A]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lote.desagioOficialPct !== null && lote.desagioOficialPct > 0 && (
                        <Badge variant="success" className="font-bold">
                          -{formatPercent(lote.desagioOficialPct)} deságio
                        </Badge>
                      )}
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
                    <button
                      type="button"
                      onClick={() => toggleFavorite(lote)}
                      aria-label={lote.favorito ? "Remover dos favoritos" : "Favoritar lote"}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 hover:text-amber-600 dark:border-[#303847] dark:bg-[#141922] cursor-pointer"
                    >
                      <Star
                        className={cn(
                          "h-4 w-4",
                          lote.favorito ? "fill-amber-400 text-amber-600" : ""
                        )}
                      />
                    </button>
                  </div>
                )}

                <CardContent className="relative flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate font-medium">
                        {lote.edital.codigoFormatado} • Lote #{lote.numero}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {lote.detalhesSincronizados ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            {lote._count.itens} itens
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800">
                            Resumo
                          </span>
                        )}
                      </div>
                    </div>

                    <Link href={`/lote/${lote.id}`} className="block">
                      <h2 className="line-clamp-2 text-base font-semibold leading-snug text-slate-900 hover:text-amber-700 dark:text-slate-100 dark:hover:text-amber-400">
                        {lote.resumoIa || `${lote.tipo} — ${lote.edital.cidade}`}
                      </h2>
                    </Link>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Tag className="h-3 w-3 shrink-0" />
                      <span className="truncate">{lote.tipo} • {lote.edital.cidade}</span>
                    </div>

                    {lote.tagsRisco.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {lote.tagsRisco.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-[10px] px-2 py-0">
                            <AlertTriangle className="mr-1 h-2.5 w-2.5 text-amber-500" />
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                      <div>
                        <span className="text-[11px] font-medium text-slate-500">
                          Lance Mínimo
                        </span>
                        <div className="text-base font-bold text-slate-900 dark:text-white">
                          {formatCurrency(lote.valorMinimo)}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] font-medium text-slate-500">
                          Avaliação RFB
                        </span>
                        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {formatCurrency(lote.valorAvaliacao)}
                        </div>
                        {economiaOficial !== null && (
                          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Econ. {formatCurrency(economiaOficial)}
                          </div>
                        )}
                      </div>
                    </div>

                    {lote.valorMercadoEstimado !== null ? (
                      <div className="flex items-center justify-between rounded-lg bg-emerald-50/80 px-3 py-2 text-xs dark:bg-emerald-950/30">
                        <span className="flex items-center gap-1 font-medium text-emerald-800 dark:text-emerald-300">
                          <TrendingUp className="h-3.5 w-3.5" />
                          Mercado: {formatCurrency(lote.valorMercadoEstimado)}
                        </span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          Margem {formatCurrency(lote.margemEstimada)}
                          {lote.roiPercentual !== null && ` (${formatPercent(lote.roiPercentual)})`}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between rounded-lg bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500 dark:bg-slate-900/40">
                        <span className="flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-slate-400" />
                          {lote.detalhesSincronizados
                            ? "Sem estimativa de mercado (use os links no detalhe)"
                            : "Sincronize os detalhes no painel para ver os itens"}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(lote.edital.dataFimPropostas)}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={officialSleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir lote no site oficial da Receita"
                        >
                          <Button size="sm" variant="ghost" className="px-2 text-xs">
                            SLE oficial
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </a>
                        <Link href={`/lote/${lote.id}`}>
                          <Button size="sm">Analisar Lote</Button>
                        </Link>
                      </div>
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
