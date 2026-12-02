"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Star,
  Sparkles,
  AlertTriangle,
  ShoppingBag,
  Loader2,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export default function LoteDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [lote, setLote] = useState<LoteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notas, setNotas] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const loadLote = useCallback(async () => {
    try {
      const res = await fetch(`/api/lotes/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setLote(data.lote);
        setNotas(data.lote.notasPessoais ?? "");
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
    try {
      await fetch(`/api/lotes/${lote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notasPessoais: notas }),
      });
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-500">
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
          <Button variant="outline">Voltar ao Dashboard</Button>
        </Link>
      </div>
    );
  }

  const imagens = Array.isArray(lote.imagensJson) ? lote.imagensJson : [];
  const avisos = Array.isArray(lote.avisosJson) ? lote.avisosJson : [];
  const officialSleUrl = `https://www25.receita.fazenda.gov.br/sle-sociedade/portal/edital/${lote.edital.edle}/lote/${lote.numero}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="text-xs text-slate-500">
              Edital {lote.edital.codigoFormatado} • {lote.edital.cidade}
            </div>
            <h1 className="text-xl font-bold">
              Lote #{lote.numero} — {lote.resumoIa || lote.tipo}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={toggleFavorite}>
            <Star
              className={`h-4 w-4 ${
                lote.favorito ? "fill-amber-400 text-amber-500" : ""
              }`}
            />
            {lote.favorito ? "Favorito" : "Favoritar"}
          </Button>
          <Button variant="outline" onClick={handleReprocess} disabled={reprocessing}>
            {reprocessing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Reprocessar IA/Preços
          </Button>
          <a href={officialSleUrl} target="_blank" rel="noopener noreferrer">
            <Button>
              Abrir no SLE Oficial
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>

      {/* Resumo Financeiro + Riscos */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Lance Mínimo</div>
            <div className="text-lg font-bold">{formatCurrency(lote.valorMinimo)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Avaliação RFB</div>
            <div className="text-lg font-bold">
              {formatCurrency(lote.valorAvaliacao)}
            </div>
            {lote.desagioOficialPct !== null && (
              <div className="text-xs font-medium text-emerald-600">
                Deságio: {formatPercent(lote.desagioOficialPct)}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Valor de Mercado (Est.)</div>
            <div className="text-lg font-bold">
              {formatCurrency(lote.valorMercadoEstimado)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Margem Est. / ROI</div>
            <div className="text-lg font-bold text-emerald-600">
              {formatCurrency(lote.margemEstimada)}
            </div>
            <div className="text-xs text-slate-500">
              ROI: {formatPercent(lote.roiPercentual)}
            </div>
          </CardContent>
        </Card>
      </div>

      {lote.tagsRisco.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Riscos sinalizados:</span>
          {lote.tagsRisco.map((tag) => (
            <Badge key={tag} variant="warning">
              <AlertTriangle className="mr-1 h-3 w-3" />
              {tag}
            </Badge>
          ))}
        </div>
      )}

      {/* Galeria */}
      {imagens.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Imagens ({imagens.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {imagens.map((img, idx) => {
                const fullUrl = resolveSleImageUrl(img.src || img.min);
                const thumbUrl = resolveSleImageUrl(img.min || img.src);
                if (!thumbUrl) return null;
                return (
                  <button
                    key={img.imllNrSq ?? idx}
                    type="button"
                    onClick={() => setZoomImg(fullUrl)}
                    className="overflow-hidden rounded-lg border border-slate-200 hover:opacity-90 dark:border-slate-700"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbUrl}
                      alt={`Imagem ${idx + 1}`}
                      className="h-28 w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabela de Itens */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Itens do Lote ({lote.itens.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-4">Qtd</th>
                  <th className="py-2 pr-4">Item / Busca Limpa (IA)</th>
                  <th className="py-2 pr-4">Preço Unit. Est.</th>
                  <th className="py-2 text-right">Comparar Preço</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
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
                    <tr key={item.id} className="align-top">
                      <td className="py-3 pr-4 whitespace-nowrap font-medium">
                        {item.quantidade} {item.unMedida}
                      </td>
                      <td className="py-3 pr-4 space-y-1">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.termoBuscaLimpo || item.descricaoOriginal}
                        </div>
                        {(item.marcaIa || item.modeloIa) && (
                          <div className="text-xs text-slate-500">
                            Marca: {item.marcaIa || "—"} • Modelo: {item.modeloIa || "—"}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedItems((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {isExpanded ? "Ocultar descrição original" : "Ver descrição original"}
                        </button>
                        {isExpanded && (
                          <p className="rounded bg-slate-50 p-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.descricaoOriginal}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap font-semibold">
                        {formatCurrency(item.precoUnitarioEstimado)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex justify-end gap-1.5">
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Avisos, Contato e Notas Pessoais */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Avisos, Erratas e Contato do Edital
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
              <p className="text-slate-500">Nenhum aviso ou errata registrado para este lote.</p>
            )}

            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="text-xs font-semibold uppercase text-slate-500">
                Armazenamento / Visitação
              </div>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                <strong>Recinto:</strong> {lote.recintoPrincipal || "Não informado"}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700 dark:text-slate-300">
                <strong>Contato do Edital:</strong>{" "}
                {lote.edital.formaContato || "Não informado"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Fim das propostas: {formatDateTime(lote.edital.dataFimPropostas)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notas Pessoais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              rows={6}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Anote aqui seu lance máximo planejado, custos de frete, observações da visitação..."
              className="w-full rounded-md border border-slate-300 bg-white p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-700 dark:bg-slate-950"
            />
            <Button onClick={saveNotes} disabled={savingNotes}>
              {savingNotes ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar Notas
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Modal de Zoom */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomImg(null)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-slate-900"
            onClick={() => setZoomImg(null)}
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="Zoom do lote"
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
