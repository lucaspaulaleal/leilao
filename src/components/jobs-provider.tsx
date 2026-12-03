"use client";

import React, { createContext, useContext, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { Loader2, CheckCircle2, AlertCircle, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BusyActionState {
  edle: string;
  action: "portal" | "sync-pf" | "sync-all" | "analyze" | "reanalyze";
  label: string;
  progressPct?: number;
}

export interface FeedbackState {
  type: "ok" | "err";
  message: string;
  editalId?: string;
}

interface JobsContextValue {
  busyAction: BusyActionState | null;
  feedback: FeedbackState | null;
  clearFeedback: () => void;
  startSyncPortal: (onUpdated?: () => Promise<void> | void) => Promise<void>;
  startSyncEdital: (params: {
    edle: string;
    editalId: string;
    apenasPF: boolean;
    limite?: number;
    onUpdated?: () => Promise<void> | void;
  }) => Promise<void>;
  startAnalyzeEdital: (params: {
    editalId: string;
    edle: string;
    resetarTodos?: boolean;
    totalInicialPendentes?: number;
    onUpdated?: () => Promise<void> | void;
  }) => Promise<void>;
  stopCurrentJob: () => void;
}

const JobsContext = createContext<JobsContextValue | null>(null);

export function JobsProvider({ children }: { children: React.ReactNode }) {
  const [busyAction, setBusyAction] = useState<BusyActionState | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const cancelRef = useRef(false);

  const clearFeedback = useCallback(() => setFeedback(null), []);

  const stopCurrentJob = useCallback(() => {
    cancelRef.current = true;
  }, []);

  const startSyncPortal = useCallback(
    async (onUpdated?: () => Promise<void> | void) => {
      if (busyAction) return;
      setBusyAction({
        edle: "PORTAL",
        action: "portal",
        label: "Buscando editais atualizados no portal da Receita Federal...",
      });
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
        if (onUpdated) await onUpdated();
      } catch (err) {
        setFeedback({
          type: "err",
          message: err instanceof Error ? err.message : "Erro ao sincronizar portal",
        });
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction]
  );

  const startSyncEdital = useCallback(
    async ({
      edle,
      editalId,
      apenasPF,
      limite,
      onUpdated,
    }: {
      edle: string;
      editalId: string;
      apenasPF: boolean;
      limite?: number;
      onUpdated?: () => Promise<void> | void;
    }) => {
      if (busyAction) return;
      setBusyAction({
        edle,
        action: apenasPF ? "sync-pf" : "sync-all",
        label: `Baixando lotes ${apenasPF ? "PF " : ""}do edital ${edle}...`,
      });
      setFeedback(null);
      try {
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
          message: `Edital ${edle} sincronizado: ${data.lotesResumoAtualizados} resumos e ${data.lotesDetalhesSincronizados} lotes detalhados (${data.errosDetalhes} erros).`,
        });
        if (onUpdated) await onUpdated();
      } catch (err) {
        setFeedback({
          type: "err",
          message: err instanceof Error ? err.message : "Erro ao sincronizar edital",
        });
      } finally {
        setBusyAction(null);
      }
    },
    [busyAction]
  );

  const startAnalyzeEdital = useCallback(
    async ({
      editalId,
      edle,
      resetarTodos = false,
      totalInicialPendentes = 0,
      onUpdated,
    }: {
      editalId: string;
      edle: string;
      resetarTodos?: boolean;
      totalInicialPendentes?: number;
      onUpdated?: () => Promise<void> | void;
    }) => {
      if (busyAction) return;
      cancelRef.current = false;
      const actionType = resetarTodos ? "reanalyze" : "analyze";
      let totalSucesso = 0;
      let totalErros = 0;
      let restantes = 1;
      let totalInicial = totalInicialPendentes;

      setBusyAction({
        edle,
        action: actionType,
        label: resetarTodos
          ? `Preparando reanálise do edital ${edle}...`
          : `Iniciando análise do edital ${edle}...`,
        progressPct: 0,
      });
      setFeedback(null);

      try {
        if (resetarTodos) {
          const resetRes = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ editalId, resetar: true }),
          });
          const resetData = await resetRes.json();
          if (!resetRes.ok || !resetData.ok) {
            throw new Error(resetData.error || "Erro ao resetar status para reanálise");
          }
          totalInicial = resetData.resetados ?? 0;
          if (onUpdated) await onUpdated();
        }

        while (restantes > 0 && !cancelRef.current) {
          const res = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ editalId, limite: 1 }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            throw new Error(data.error || "Erro ao analisar pendentes");
          }

          totalSucesso += data.sucesso ?? 0;
          totalErros += data.erros ?? 0;
          restantes = data.restantes ?? 0;
          const doneCount = totalSucesso + totalErros;
          const totalAlvo = Math.max(totalInicial, doneCount + restantes);
          const pct =
            totalAlvo > 0 ? Math.min(100, Math.round((doneCount / totalAlvo) * 100)) : 100;
          const modeUsed = data.resultados?.[0]?.mode === "gemini" ? "Gemini" : "Local";

          setBusyAction({
            edle,
            action: actionType,
            label: `${resetarTodos ? "Reanalisando" : "Analisando"} ${edle} (${modeUsed}): ${doneCount}/${totalAlvo} (${pct}%) • ${restantes} restantes`,
            progressPct: pct,
          });

          if (onUpdated) await onUpdated();

          if ((data.totalProcessados ?? 0) === 0 || restantes === 0 || cancelRef.current) {
            break;
          }

          if (modeUsed === "Gemini") {
            await new Promise((resolve) => setTimeout(resolve, 4000));
          }
        }

        const stoppedByUser = cancelRef.current && restantes > 0;
        setFeedback({
          type: "ok",
          editalId,
          message: stoppedByUser
            ? `Análise de ${edle} pausada: ${totalSucesso} lotes processados, ${restantes} ainda pendentes.`
            : `Análise completa de ${edle}: ${totalSucesso} lotes processados (${totalErros} erros).`,
        });
      } catch (err) {
        setFeedback({
          type: "err",
          message: err instanceof Error ? err.message : "Erro ao analisar lotes",
        });
      } finally {
        cancelRef.current = false;
        setBusyAction(null);
      }
    },
    [busyAction]
  );

  return (
    <JobsContext.Provider
      value={{
        busyAction,
        feedback,
        clearFeedback,
        startSyncPortal,
        startSyncEdital,
        startAnalyzeEdital,
        stopCurrentJob,
      }}
    >
      {children}

      {/* Barra global flutuante para não interromper ao trocar de página */}
      {(busyAction || feedback) && (
        <div className="fixed bottom-4 right-4 z-50 w-[min(440px,calc(100vw-2rem))]">
          {busyAction ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50/95 p-3.5 text-xs text-amber-950 shadow-lg backdrop-blur dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-100">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600 dark:text-amber-400" />
                  <span className="line-clamp-2">{busyAction.label}</span>
                </div>
                {(busyAction.action === "analyze" || busyAction.action === "reanalyze") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={stopCurrentJob}
                    className="h-7 shrink-0 border-amber-400 bg-white px-2.5 text-[11px] text-amber-900 hover:bg-amber-100"
                  >
                    Parar
                  </Button>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200 dark:bg-amber-900">
                {typeof busyAction.progressPct === "number" ? (
                  <div
                    className="h-full rounded-full bg-amber-600 transition-all duration-300 dark:bg-amber-400"
                    style={{ width: `${Math.max(4, busyAction.progressPct)}%` }}
                  />
                ) : (
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-amber-600 dark:bg-amber-400" />
                )}
              </div>
            </div>
          ) : feedback ? (
            <div
              className={`rounded-xl border p-3.5 text-xs shadow-lg backdrop-blur ${
                feedback.type === "ok"
                  ? "border-emerald-300 bg-emerald-50/95 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100"
                  : "border-red-300 bg-red-50/95 text-red-950 dark:border-red-800 dark:bg-red-950/95 dark:text-red-100"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  {feedback.type === "ok" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <span>{feedback.message}</span>
                </div>
                <button
                  type="button"
                  onClick={clearFeedback}
                  aria-label="Fechar aviso"
                  className="rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {feedback.editalId && (
                <div className="mt-2 flex justify-end">
                  <Link href={`/editais/${feedback.editalId}`}>
                    <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]">
                      Ver Resumo do Edital
                      <ArrowRight className="h-3 w-3" />
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </JobsContext.Provider>
  );
}

export function useJobs() {
  const ctx = useContext(JobsContext);
  if (!ctx) {
    throw new Error("useJobs must be used inside JobsProvider");
  }
  return ctx;
}
