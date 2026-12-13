-- CreateEnum
CREATE TYPE "Role" AS ENUM ('VENDEDOR', 'GESTOR');

-- CreateEnum
CREATE TYPE "Fase" AS ENUM ('PROSPECCAO', 'REUNIAO', 'PROPOSTA', 'NEGOCIACAO', 'NEG_AVANCADA', 'FECHAMENTO');

-- CreateEnum
CREATE TYPE "StatusOportunidade" AS ENUM ('ABERTA', 'GANHA', 'PERDIDA');

-- CreateEnum
CREATE TYPE "Origem" AS ENUM ('INBOUND', 'OUTBOUND', 'INDICACAO', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoAtividade" AS ENUM ('LIGACAO', 'REUNIAO', 'EMAIL', 'WHATSAPP', 'FOLLOW_UP', 'NOTA');

-- CreateEnum
CREATE TYPE "PapelContato" AS ENUM ('DECISOR', 'USUARIO', 'INFLUENCIADOR', 'COMPRADOR', 'OUTRO');

-- CreateEnum
CREATE TYPE "MotivoPerda" AS ENUM ('PRECO', 'TIMING', 'CONCORRENTE', 'SEM_RESPOSTA', 'SEM_ORCAMENTO', 'SEM_FIT', 'OUTRO');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'VENDEDOR',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "segmento" TEXT,
    "site" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contato" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cargo" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "papel" "PapelContato" NOT NULL DEFAULT 'OUTRO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Oportunidade" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "valorCentavos" BIGINT NOT NULL,
    "fase" "Fase" NOT NULL DEFAULT 'PROSPECCAO',
    "status" "StatusOportunidade" NOT NULL DEFAULT 'ABERTA',
    "mesExpectativa" TEXT NOT NULL,
    "origem" "Origem" NOT NULL DEFAULT 'OUTBOUND',
    "indicadaPorEmpresaId" TEXT,
    "proximaAcao" TEXT,
    "proximaAcaoEm" TIMESTAMP(3),
    "motivoPerda" "MotivoPerda",
    "detalhePerda" TEXT,
    "valorFechadoCentavos" BIGINT,
    "fechadaEm" TIMESTAMP(3),
    "ultimaInteracaoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Oportunidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricoFase" (
    "id" TEXT NOT NULL,
    "oportunidadeId" TEXT NOT NULL,
    "deFase" "Fase",
    "paraFase" "Fase",
    "deStatus" "StatusOportunidade",
    "paraStatus" "StatusOportunidade",
    "pulouFases" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricoFase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atividade" (
    "id" TEXT NOT NULL,
    "oportunidadeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tipo" "TipoAtividade" NOT NULL,
    "descricao" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Atividade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meta" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "valorCentavos" BIGINT NOT NULL,

    CONSTRAINT "Meta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Empresa_nome_idx" ON "Empresa"("nome");

-- CreateIndex
CREATE INDEX "Oportunidade_ownerId_status_idx" ON "Oportunidade"("ownerId", "status");

-- CreateIndex
CREATE INDEX "Oportunidade_mesExpectativa_idx" ON "Oportunidade"("mesExpectativa");

-- CreateIndex
CREATE INDEX "HistoricoFase_oportunidadeId_em_idx" ON "HistoricoFase"("oportunidadeId", "em");

-- CreateIndex
CREATE UNIQUE INDEX "Meta_userId_mes_key" ON "Meta"("userId", "mes");

-- AddForeignKey
ALTER TABLE "Contato" ADD CONSTRAINT "Contato_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Oportunidade" ADD CONSTRAINT "Oportunidade_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Oportunidade" ADD CONSTRAINT "Oportunidade_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoFase" ADD CONSTRAINT "HistoricoFase_oportunidadeId_fkey" FOREIGN KEY ("oportunidadeId") REFERENCES "Oportunidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Atividade" ADD CONSTRAINT "Atividade_oportunidadeId_fkey" FOREIGN KEY ("oportunidadeId") REFERENCES "Oportunidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meta" ADD CONSTRAINT "Meta_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
