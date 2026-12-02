"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gavel, RefreshCw, LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <Gavel className="h-4 w-4" />
          </div>
          <span>SLE Analyzer</span>
          <span className="hidden rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 sm:inline-block dark:bg-emerald-900/40 dark:text-emerald-300">
            Receita Federal
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              pathname === "/"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Lotes</span>
          </Link>
          <Link
            href="/sync"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              pathname === "/sync"
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
