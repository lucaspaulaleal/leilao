"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gavel, RefreshCw, LayoutDashboard, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-white shadow-sm transition-transform group-hover:scale-105 dark:from-emerald-500 dark:to-teal-600">
            <Gavel className="h-4.5 w-4.5" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                SLE Analyzer
              </span>
              <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex items-center gap-1 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                <Sparkles className="h-2.5 w-2.5" />
                Receita Federal
              </span>
            </div>
            <span className="hidden text-[11px] text-slate-500 sm:block dark:text-slate-400">
              Radar inteligente de oportunidades em leilões
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 p-1 dark:bg-slate-900">
          <Link
            href="/"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all",
              pathname === "/" || pathname.startsWith("/lote/")
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Oportunidades</span>
          </Link>
          <Link
            href="/sync"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all",
              pathname === "/sync"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            )}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Editais & Sync</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
