import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { JobsProvider } from "@/components/jobs-provider";

export const metadata: Metadata = {
  title: "Bom Leilão | Radar de Leilões da Receita Federal",
  description:
    "Radar curado para comparar e analisar lotes dos leilões da Receita Federal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[#FAF9F6] font-sans text-[#1C1917] dark:bg-[#0C0F14] dark:text-stone-100">
        <JobsProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
            {children}
          </main>
        </JobsProvider>
      </body>
    </html>
  );
}
