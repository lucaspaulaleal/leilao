"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Star,
  Sparkles,
  AlertTriangle,
  ShoppingBag,
  Loader2,
  Save,
  X,
  Check,
  Copy,
  MapPin,
  Clock,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatCurrency,
  formatPercent,
  formatDateTime,
  resolveSleImageUrl,
  pickCoverImageIndex,
  cn,
} from "@/lib/utils";

interface SleImage {
  imllNrSq?: number;
  src?: string;
  min?: string;
}

interface AvisoErrata {
  data?: string;
  tipo?: string;
  texto?: string;
}

interface ItemLote {
  id: string;
  descricaoOriginal: string;
  quantidade: number;
  unMedida: string;
  recintoArmazenador: string;
  marcaIa: string | null;
  modeloIa: string | null;
  termoBuscaLimpo: string | null;
  precoUnitarioEstimado: number | null;
  urlMercadoLivre: string | null;
  urlGoogleShopping: string | null;
}

interface LoteDetail {
  id: string;
  numero: number;
  tipo: string;
  valorMinimo: number;
  valorAvaliacao: number | null;
  desagioOficialPct: number | null;
  permitePF: boolean;
  recintoPrincipal: string | null;
  uf: string | null;
  nrAvisos: number;
  nrErratas: number;
  avisosJson: AvisoErrata[];
  imagensJson: SleImage[];
  detalhesSincronizados: boolean;
  statusAnalise: string;
  resumoIa: string | null;
  tagsRisco: string[];
  valorMercadoEstimado: number | null;
  margemEstimada: number | null;
  roiPercentual: number | null;
  favorito: boolean;
  notasPessoais: string | null;
  edital: {
    id: string;
    edle: string;
    codigoFormatado: string;
    cidade: string;
    orgao: string;
    situacaoLabel: string;
    dataFimPropostas: string | null;
    formaContato: string | null;
  };
  itens: ItemLote[];
}

interface Neighbors {
  prevId: string | null;
  prevNumero: number | null;
  nextId: string | null;
  nextNumero: number | null;
}

export default function LoteDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [lote, setLote] = useState<LoteDetail | null>(null);
  const [neighbors, setNeighbors] = useState<Neighbors>({
    prevId: null,
    prevNumero: null,
    nextId: null,
    nextNumero: null,
  });
  const [loading, setLoading] = useState(true);
  const [notas, setNotas] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [copiedContact, setCopiedContact] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const loadLote = useCallback(async () => {
    try {
      const res = await fetch(`/api/lotes/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setLote(data.lote);
        setNotas(data.lote.notasPessoais ?? "");
        const imgs = Array.isArray(data.lote.imagensJson) ? data.lote.imagensJson : [];
        setSelectedImgIdx(pickCoverImageIndex(imgs));
        if (data.neighbors) {
          setNeighbors(data.neighbors);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLote();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLote]);

  const imagens = useMemo(
    () => (Array.isArray(lote?.imagensJson) ? lote.imagensJson : []),
    [lote]
  );
  const totalImages = imagens.length;

  const goToImage = useCallback(
    (nextIdx: number) => {
      if (totalImages === 0) return;
      const normalized = ((nextIdx % totalImages) + totalImages) % totalImages;
      setSelectedImgIdx(normalized);
      if (zoomImg) {
        const nextUrl = resolveSleImageUrl(
          imagens[normalized]?.src || imagens[normalized]?.min
        );
        if (nextUrl) setZoomImg(nextUrl);
      }
    },
    [totalImages, zoomImg, imagens]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setZoomImg(null);
        return;
      }
      if (zoomImg) {
        if (e.key === "ArrowLeft") goToImage(selectedImgIdx - 1);
        if (e.key === "ArrowRight") goToImage(selectedImgIdx + 1);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft" && neighbors.prevId) {
        router.push(`/lote/${neighbors.prevId}`);
      } else if (e.key === "ArrowRight" && neighbors.nextId) {
        router.push(`/lote/${neighbors.nextId}`);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomImg, selectedImgIdx, goToImage, neighbors.prevId, neighbors.nextId, router]);

  async function toggleFavorite() {
    if (!lote) return;
    const nextValue = !lote.favorito;
    setLote({ ...lote, favorito: nextValue });
    await fetch(`/api/lotes/${lote.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorito: nextValue }),
    });
  }

  async function saveNotes() {
    if (!lote) return;
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      await fetch(`/api/lotes/${lote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notasPessoais: notas }),
      });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2500);
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleReprocess() {
    if (!lote) return;
    setReprocessing(true);
    try {
      await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loteId: lote.id }),
      });
      await loadLote();
    } finally {
      setReprocessing(false);
    }
  }

  function copyContact() {
    if (!lote?.edital.formaContato) return;
    navigator.clipboard.writeText(lote.edital.formaContato).catch(() => {});
    setCopiedContact(true);
    setTimeout(() => setCopiedContact(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Carregando detalhes do lote...
      </div>
    );
  }

  if (!lote) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="text-slate-600">Lote não encontrado.</p>
        <Link href="/">
          <Button variant="outline">Voltar ao Radar</Button>
        </Link>
      </div>
    );
  }

  const avisos = Array.isArray(lote.avisosJson) ? lote.avisosJson : [];
  const activeImg = imagens[selectedImgIdx] ?? imagens[0];
  const mainImgUrl = resolveSleImageUrl(activeImg?.src || activeImg?.min);
  const officialSleUrl = `https://www25.receita.fazenda.gov.br/sle-sociedade/portal/edital/${lote.edital.edle}/lote/${lote.numero}`;
  const economiaOficial =
    lote.valorAvaliacao && lote.valorAvaliacao > lote.valorMinimo
      ? lote.valorAvaliacao - lote.valorMinimo
      : null;

  return (
    <div className="space-y-6">
      {/* Barra de Navegação entre Lotes */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white/80 px-4 py-2.5 dark:border-[#232A36] dark:bg-[#141922]">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Oportunidades
        </Link>

        <div className="flex items-center gap-2">
          {neighbors.prevId ? (
            <Link href={`/lote/${neighbors.prevId}`}>
              <Button size="sm" variant="outline">
                <ChevronLeft className="h-4 w-4" />
                Anterior (#{neighbors.prevNumero})
              </Button>
            </Link>
          ) : (
            <Button size="sm" variant="outline" disabled>
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
          )}

          <span className="hidden text-xs font-medium text-stone-400 sm:inline">
            Lote #{lote.numero}
          </span>

          {neighbors.nextId ? (
            <Link href={`/lote/${neighbors.nextId}`}>
              <Button size="sm" variant="outline">
                Próximo (#{neighbors.nextNumero})
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <Button size="sm" variant="outline" disabled>
              Próximo
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Edital {lote.edital.codigoFormatado}
              </span>
              <span>•</span>
              <span>{lote.edital.cidade}</span>
              <span>•</span>
              <Badge variant={lote.permitePF ? "info" : "warning"}>
                {lote.permitePF ? "PF Liberado" : "Apenas PJ"}
              </Badge>
              {lote.uf && <Badge variant="secondary">{lote.uf}</Badge>}
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
              Lote #{lote.numero} — {lote.resumoIa || lote.tipo}
            </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" onClick={toggleFavorite}>
            <Star
              className={cn(
                "h-4 w-4",
                lote.favorito ? "fill-amber-400 text-amber-500" : ""
              )}
            />
            {lote.favorito ? "Favorito" : "Favoritar"}
          </Button>
          <Button variant="outline" onClick={handleReprocess} disabled={reprocessing}>
            {reprocessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Reanalisar
          </Button>
          <a href={officialSleUrl} target="_blank" rel="noopener noreferrer">
            <Button>
              Abrir no SLE Oficial
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {/* Painel Financeiro */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Lance Mínimo</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(lote.valorMinimo)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">Valor inicial</div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Avaliação RFB</div>
            <div className="mt-1 text-2xl font-bold">
              {formatCurrency(lote.valorAvaliacao)}
            </div>
            {lote.desagioOficialPct !== null && (
              <div className="mt-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Deságio -{formatPercent(lote.desagioOficialPct)}
                {economiaOficial !== null && ` (${formatCurrency(economiaOficial)})`}
              </div>
            )}
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Mercado Estimado</div>
            <div className="mt-1 text-2xl font-bold">
              {formatCurrency(lote.valorMercadoEstimado)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {lote.valorMercadoEstimado !== null ? "Base IA / ML" : "Compare nos links abaixo"}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Margem Est. / ROI</div>
            <div
              className={cn(
                "mt-1 text-2xl font-bold",
                (lote.margemEstimada ?? 0) > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-slate-500"
              )}
            >
              {formatCurrency(lote.margemEstimada)}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              ROI: {formatPercent(lote.roiPercentual)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Layout Principal em 2 Colunas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Galeria + Itens */}
        <div className="space-y-6 lg:col-span-7">
          {imagens.length > 0 && (
            <Card className="overflow-hidden">
              <CardContent className="p-4 space-y-3">
                {mainImgUrl && (
                  <div className="group relative h-80 w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setZoomImg(mainImgUrl)}
                      className="block h-full w-full cursor-zoom-in"
                      aria-label="Ampliar imagem"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mainImgUrl}
                        alt={`Lote ${lote.numero}`}
                        className="h-full w-full object-contain"
                      />
                    </button>

                    {imagens.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => goToImage(selectedImgIdx - 1)}
                          aria-label="Foto anterior"
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-2 text-white shadow transition-opacity hover:bg-black/85 cursor-pointer"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => goToImage(selectedImgIdx + 1)}
                          aria-label="Próxima foto"
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-2 text-white shadow transition-opacity hover:bg-black/85 cursor-pointer"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                        <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white">
                          {selectedImgIdx + 1} / {imagens.length}
                        </span>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setZoomImg(mainImgUrl)}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white opacity-90 hover:opacity-100 cursor-pointer"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                      Ampliar
                    </button>
                  </div>
                )}

                {imagens.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {imagens.map((img, idx) => {
                      const thumbUrl = resolveSleImageUrl(img.min || img.src);
                      if (!thumbUrl) return null;
                      return (
                        <button
                          key={img.imllNrSq ?? idx}
                          type="button"
                          onClick={() => setSelectedImgIdx(idx)}
                          className={cn(
                            "h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all cursor-pointer",
                            idx === selectedImgIdx
                              ? "border-slate-900 dark:border-white"
                              : "border-transparent opacity-70 hover:opacity-100"
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbUrl}
                            alt={`Miniatura ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Itens do Lote ({lote.itens.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {lote.itens.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-800/40">
                  Os itens detalhados deste lote ainda não foram sincronizados. Vá em{" "}
                  <Link href="/sync" className="font-semibold text-blue-600 underline">
                    Editais & Sync
                  </Link>{" "}
                  para baixar os detalhes.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lote.itens.map((item) => {
                    const isExpanded = Boolean(expandedItems[item.id]);
                    const searchQuery = encodeURIComponent(
                      item.termoBuscaLimpo || item.descricaoOriginal.slice(0, 60)
                    );
                    const googleUrl =
                      item.urlGoogleShopping ||
                      `https://www.google.com/search?tbm=shop&q=${searchQuery}`;
                    const mlUrl =
                      item.urlMercadoLivre ||
                      `https://lista.mercadolivre.com.br/${searchQuery}`;

                    return (
                      <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="secondary">
                                {item.quantidade} {item.unMedida}
                              </Badge>
                              {item.marcaIa && (
                                <Badge variant="outline">{item.marcaIa}</Badge>
                              )}
                              {item.modeloIa && (
                                <Badge variant="outline">{item.modeloIa}</Badge>
                              )}
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.termoBuscaLimpo || item.descricaoOriginal}
                            </div>
                          </div>

                          {item.precoUnitarioEstimado !== null && (
                            <div className="text-left sm:text-right shrink-0">
                              <div className="text-[11px] text-slate-500">Unitário Est.</div>
                              <div className="font-bold text-emerald-600">
                                {formatCurrency(item.precoUnitarioEstimado)}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedItems((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            className="text-xs font-medium text-blue-600 hover:underline cursor-pointer dark:text-blue-400"
                          >
                            {isExpanded
                              ? "Ocultar descrição oficial"
                              : "Ver descrição oficial completa"}
                          </button>

                          <div className="flex flex-wrap gap-1.5">
                            <a href={googleUrl} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="outline">
                                <ShoppingBag className="h-3.5 w-3.5" />
                                Google Shopping
                              </Button>
                            </a>
                            <a href={mlUrl} target="_blank" rel="noopener noreferrer">
                              <Button size="sm" variant="outline">
                                Mercado Livre
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            </a>
                          </div>
                        </div>

                        {isExpanded && (
                          <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.descricaoOriginal}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita: Riscos, Avisos, Localização e Notas */}
        <div className="space-y-6 lg:col-span-5">
          {lote.tagsRisco.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Pontos de Atenção
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {lote.tagsRisco.map((tag) => (
                  <Badge key={tag} variant="warning">
                    {tag}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Avisos, Erratas e Visitação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {avisos.length > 0 ? (
                <div className="space-y-2">
                  {avisos.map((av, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/40"
                    >
                      <div className="font-semibold text-amber-900 dark:text-amber-300">
                        {av.tipo || "Aviso"} • {av.data}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-amber-800 dark:text-amber-200">
                        {av.texto}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Nenhum aviso ou errata registrado para este lote.
                </p>
              )}

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <div>
                    <span className="font-semibold">Recinto: </span>
                    {lote.recintoPrincipal || "Sincronize os detalhes para exibir"}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <div>
                    <span className="font-semibold">Fim das propostas: </span>
                    {formatDateTime(lote.edital.dataFimPropostas)}
                  </div>
                </div>

                {lote.edital.formaContato && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Contato para Visitação
                      </span>
                      <button
                        type="button"
                        onClick={copyContact}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
                      >
                        {copiedContact ? (
                          <>
                            <Check className="h-3 w-3" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                      {lote.edital.formaContato}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notas Pessoais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <textarea
                rows={5}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Anote aqui seu lance máximo planejado, custos de frete, observações da visitação..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex items-center gap-3">
                <Button onClick={saveNotes} disabled={savingNotes}>
                  {savingNotes ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Salvar Notas
                </Button>
                {notesSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <Check className="h-3.5 w-3.5" />
                    Notas salvas!
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal de Zoom */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomImg(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-slate-900 shadow cursor-pointer"
            onClick={() => setZoomImg(null)}
          >
            <X className="h-5 w-5" />
          </button>

          {imagens.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={(e) => {
                  e.stopPropagation();
                  goToImage(selectedImgIdx - 1);
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-slate-900 shadow hover:bg-white cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Próxima foto"
                onClick={(e) => {
                  e.stopPropagation();
                  goToImage(selectedImgIdx + 1);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-slate-900 shadow hover:bg-white cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
              <span className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-white">
                {selectedImgIdx + 1} / {imagens.length}
              </span>
            </>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="Zoom do lote"
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
