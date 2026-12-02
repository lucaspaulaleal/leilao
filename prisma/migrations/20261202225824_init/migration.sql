-- CreateEnum
CREATE TYPE "StatusAnalise" AS ENUM ('PENDENTE', 'PROCESSADO', 'ERRO');

-- CreateTable
CREATE TABLE "Edital" (
    "id" TEXT NOT NULL,
    "edle" TEXT NOT NULL,
    "codigoFormatado" TEXT NOT NULL,
    "situacaoLabel" TEXT NOT NULL,
    "orgao" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "permitePF" BOOLEAN NOT NULL,
    "dataInicioPropostas" TIMESTAMP(3),
    "dataFimPropostas" TIMESTAMP(3),
    "dataClassificacao" TIMESTAMP(3),
    "dataAberturaLances" TIMESTAMP(3),
    "formaContato" TEXT,
    "totalLotes" INTEGER NOT NULL,
    "ultimaSincronizacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Edital_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lote" (
    "id" TEXT NOT NULL,
    "editalId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "situacaoLote" INTEGER NOT NULL DEFAULT 0,
    "valorMinimo" DOUBLE PRECISION NOT NULL,
    "valorAvaliacao" DOUBLE PRECISION,
    "desagioOficialPct" DOUBLE PRECISION,
    "permitePF" BOOLEAN NOT NULL,
    "recintoPrincipal" TEXT,
    "uf" TEXT,
    "nrAvisos" INTEGER NOT NULL DEFAULT 0,
    "nrErratas" INTEGER NOT NULL DEFAULT 0,
    "avisosJson" JSONB NOT NULL DEFAULT '[]',
    "imagensJson" JSONB NOT NULL DEFAULT '[]',
    "detalhesSincronizados" BOOLEAN NOT NULL DEFAULT false,
    "statusAnalise" "StatusAnalise" NOT NULL DEFAULT 'PENDENTE',
    "resumoIa" TEXT,
    "tagsRisco" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "valorMercadoEstimado" DOUBLE PRECISION,
    "margemEstimada" DOUBLE PRECISION,
    "roiPercentual" DOUBLE PRECISION,
    "favorito" BOOLEAN NOT NULL DEFAULT false,
    "notasPessoais" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemLote" (
    "id" TEXT NOT NULL,
    "loteId" TEXT NOT NULL,
    "descricaoOriginal" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "unMedida" TEXT NOT NULL,
    "recintoArmazenador" TEXT NOT NULL,
    "marcaIa" TEXT,
    "modeloIa" TEXT,
    "termoBuscaLimpo" TEXT,
    "precoUnitarioEstimado" DOUBLE PRECISION,
    "urlMercadoLivre" TEXT,
    "urlGoogleShopping" TEXT,

    CONSTRAINT "ItemLote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Edital_edle_key" ON "Edital"("edle");

-- CreateIndex
CREATE INDEX "Lote_editalId_idx" ON "Lote"("editalId");

-- CreateIndex
CREATE INDEX "Lote_statusAnalise_idx" ON "Lote"("statusAnalise");

-- CreateIndex
CREATE INDEX "Lote_permitePF_idx" ON "Lote"("permitePF");

-- CreateIndex
CREATE INDEX "Lote_desagioOficialPct_idx" ON "Lote"("desagioOficialPct");

-- CreateIndex
CREATE INDEX "Lote_margemEstimada_idx" ON "Lote"("margemEstimada");

-- CreateIndex
CREATE INDEX "ItemLote_loteId_idx" ON "ItemLote"("loteId");

-- AddForeignKey
ALTER TABLE "Lote" ADD CONSTRAINT "Lote_editalId_fkey" FOREIGN KEY ("editalId") REFERENCES "Edital"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemLote" ADD CONSTRAINT "ItemLote_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "Lote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
