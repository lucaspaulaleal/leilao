"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Gavel, RefreshCw, LayoutDashboard, Moon, Sun, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("bom-leilao-theme");
    const shouldUseDark =
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", shouldUseDark);
    const timer = window.setTimeout(() => setDark(shouldUseDark), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleTheme() {
    const nextTheme = !dark;
    setDark(nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme);
    window.localStorage.setItem("bom-leilao-theme", nextTheme ? "dark" : "light");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-md dark:border-[#232A36] dark:bg-[#0C0F14]/95">
      <div className="mx-auto grid min-h-[72px] max-w-[1440px] grid-cols-[1fr_auto] items-center gap-3 px-4 py-2 sm:px-6 lg:h-[72px] lg:grid-cols-[1fr_auto_1fr] lg:px-8 lg:py-0">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-900 shadow-sm transition-transform group-hover:-rotate-6 dark:border-[#303847] dark:bg-[#141922] dark:text-stone-100">
            <Gavel className="h-[18px] w-[18px]" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="editorial-title text-[19px] font-bold leading-none text-stone-900 dark:text-white">
              Bom Leilão
            </span>
            <span className="mt-1 hidden truncate text-[10px] font-medium uppercase tracking-[0.11em] text-stone-500 sm:block dark:text-stone-400">
              Radar de Leilões da Receita Federal
            </span>
          </div>
        </Link>

        <nav className="order-3 col-span-2 flex items-center justify-center gap-1 border-t border-stone-200 py-2 lg:order-none lg:col-span-1 lg:border-0 lg:py-0 dark:border-[#232A36]">
          <Link
            href="/"
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              pathname === "/" || pathname.startsWith("/lote/") || pathname.startsWith("/editais/")
                ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#1B222D] dark:hover:text-white"
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Oportunidades</span>
          </Link>
          <Link
            href="/favoritos"
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              pathname === "/favoritos"
                ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#1B222D] dark:hover:text-white"
            )}
          >
            <Star className="h-4 w-4" />
            <span>Favoritos</span>
          </Link>
          <Link
            href="/sync"
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              pathname === "/sync"
                ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#1B222D] dark:hover:text-white"
            )}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Editais & Sync</span>
          </Link>
        </nav>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-700 transition-colors hover:border-amber-500 hover:text-amber-700 dark:border-[#303847] dark:bg-[#141922] dark:text-stone-200 dark:hover:border-amber-500 dark:hover:text-amber-400"
            aria-label={dark ? "Ativar modo claro" : "Ativar modo noturno"}
            title={dark ? "Modo claro" : "Modo noturno"}
          >
            {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>
    </header>
  );
}
