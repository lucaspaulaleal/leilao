"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Star, ExternalLink, Loader2, TrendingUp, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  formatCurrency,
  formatPercent,
  formatDateTime,
  resolveSleImageUrl,
  pickCoverImageIndex,
} from "@/lib/utils";

interface FavLote {
  id: string;
  numero: number;
  tipo: string;
  valorMinimo: number;
  valorAvaliacao: number | null;
  desagioOficialPct: number | null;
  permitePF: boolean;
  uf: string | null;
  imagensJson: { src?: string; min?: string }[];
  resumoIa: string | null;
  valorMercadoEstimado: number | null;
  margemEstimada: number | null;
  roiPercentual: number | null;
  notasPessoais: string | null;
  edital: {
    id: string;
    edle: string;
    codigoFormatado: string;
    cidade: string;
    dataFimPropostas: string | null;
  };
}

export default function FavoritosPage() {
  const [lotes, setLotes] = useState<FavLote[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState("desagio");

  const loadFavorites = useCallback(async () => {
    try {
      const res = await fetch(`/api/lotes?apenasFavoritos=true&sort=${sort}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.ok) {
        setLotes(data.lotes);
      }
    } finally {
      setLoading(false);
    }
  }, [sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFavorites();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFavorites]);

  async function removeFavorite(id: string) {
    setLotes((prev) => prev.filter((l) => l.id !== id));
    await fetch(`/api/lotes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorito: false }),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-400">
            <span className="h-px w-8 bg-amber-600" />
            Seleção pessoal
          </div>
          <h1 className="editorial-title flex items-center gap-2 text-3xl font-bold text-stone-900 dark:text-white sm:text-4xl">
            <Star className="h-7 w-7 fill-amber-400 text-amber-500" />
            Lotes Favoritos ({lotes.length})
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Acompanhe de perto os lotes que você marcou para dar lance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-52">
            <option value="desagio">Ordenar: Maior Deságio</option>
            <option value="margem">Ordenar: Maior Margem</option>
            <option value="menor_lance">Ordenar: Menor Lance</option>
            <option value="encerramento">Ordenar: Encerra Primeiro</option>
          </Select>
          <Link href="/">
            <Button variant="outline">Explorar Radar</Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-stone-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Carregando favoritos...
        </div>
      ) : lotes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <Star className="mx-auto h-8 w-8 text-stone-300" />
            <p className="text-base font-medium text-stone-700 dark:text-stone-300">
              Você ainda não favoritou nenhum lote.
            </p>
            <p className="text-sm text-stone-500">
              Clique na estrela em qualquer lote do Radar para salvá-lo aqui.
            </p>
            <Link href="/">
              <Button>Ir para Oportunidades</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lotes.map((lote) => {
            const imgs = Array.isArray(lote.imagensJson) ? lote.imagensJson : [];
            const coverIdx = pickCoverImageIndex(imgs);
            const firstImg = imgs[coverIdx] ?? null;
            const thumbUrl = resolveSleImageUrl(firstImg?.min || firstImg?.src);

            return (
              <Card key={lote.id} className="overflow-hidden">
                {thumbUrl && (
                  <Link href={`/lote/${lote.id}`} className="relative block h-40 w-full bg-stone-100 dark:bg-stone-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbUrl}
                      alt={`Lote ${lote.numero}`}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                )}

                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                        <span className="font-semibold text-stone-700 dark:text-stone-300">
                          {lote.edital.cidade}
                        </span>
                        <span>• #{lote.numero}</span>
                        <Badge variant={lote.permitePF ? "info" : "warning"}>
                          {lote.permitePF ? "PF" : "PJ"}
                        </Badge>
                        {lote.desagioOficialPct !== null && (
                          <Badge variant="success">
                            -{formatPercent(lote.desagioOficialPct)}
                          </Badge>
                        )}
                      </div>
                      <Link href={`/lote/${lote.id}`}>
                        <h2 className="line-clamp-2 text-base font-bold text-stone-900 hover:text-amber-700 dark:text-white">
                          {lote.resumoIa || lote.tipo}
                        </h2>
                      </Link>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFavorite(lote.id)}
                      title="Remover dos favoritos"
                      className="rounded-full p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-xs dark:bg-stone-800/50">
                    <div>
                      <span className="text-stone-500">Lance Mínimo</span>
                      <div className="text-sm font-bold">{formatCurrency(lote.valorMinimo)}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-stone-500">Avaliação RFB</span>
                      <div className="font-semibold">{formatCurrency(lote.valorAvaliacao)}</div>
                    </div>
                  </div>

                  {lote.margemEstimada !== null && (
                    <div className="flex items-center justify-between rounded-lg bg-emerald-50/80 px-3 py-1.5 text-xs text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <TrendingUp className="h-3.5 w-3.5" /> Margem Est.
                      </span>
                      <span className="font-bold">
                        {formatCurrency(lote.margemEstimada)} ({formatPercent(lote.roiPercentual)})
                      </span>
                    </div>
                  )}

                  {lote.notasPessoais && (
                    <p className="line-clamp-2 rounded-lg border border-stone-200 bg-stone-50/60 p-2 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                      {lote.notasPessoais}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(lote.edital.dataFimPropostas)}
                    </span>
                    <Link href={`/lote/${lote.id}`}>
                      <Button size="sm">
                        Ver Lote
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </Link>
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
