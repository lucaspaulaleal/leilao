# SLE Analyzer — Plataforma Pessoal de Análise de Leilões da Receita Federal

Aplicação web **100% TypeScript e gratuita** para sincronizar editais e lotes do **Sistema Leilão Eletrônico (SLE)** da Receita Federal, limpar descrições com IA (ou fallback local gratuito), sinalizar riscos (avisos/erratas/avarias) e rankear os lotes com melhor custo-benefício.

---

## Principais Funcionalidades

- **Sincronização em 2 níveis com a API pública do SLE** (`src/services/sle-sync.ts`):
  - **Nível 1 (Portal):** descobre todos os editais ativos e próximos.
  - **Nível 2 (Edital & Lotes):** busca valores mínimos, avaliação oficial da Receita (`desagioOficialPct`), itens, recintos, imagens e avisos/erratas respeitando rate limit (máx. 5 requisições simultâneas + 300ms de delay).
  - Re-sincroniza automaticamente se `nrAvisos` ou `nrErratas` aumentar.
- **Análise Inteligente com Custo Zero** (`src/services/ai-analyzer.ts`):
  - **Com `GEMINI_API_KEY` (Free Tier):** usa `gemini-2.5-flash` com Structured Outputs para extrair marca, modelo, termo limpo de busca, resumo objetivo, estimativa conservadora de preço de mercado e tags de risco (`APENAS_PJ`, `OUTRO_ESTADO`, `AVARIADO`, `SEM_TESTE`, `SUCATA`, `SEM_ACESSORIOS`).
  - **Sem `GEMINI_API_KEY` (Fallback gratuito):** limpeza determinística via regex e detecção local de riscos, permitindo usar o sistema imediatamente sem configurar nenhuma chave.
- **Precificação & Comparação** (`src/services/pricing.ts`):
  - Gera links de **1 clique** para **Google Shopping** e **Mercado Livre** em cada item.
  - Calcula `valorMercadoEstimado`, `margemEstimada` (com fator de liquidez configurável, padrão `0.65`) e `roiPercentual`.
- **Interface Web Completa**:
  - `/` — Dashboard com filtros avançados (Edital, UF, Tipo, Apenas PF, Favoritos, Ocultar Riscos Críticos, Faixa de Lance, Data Limite, Busca) e ordenação (Margem, ROI, Deságio Oficial, Menor Lance, Encerramento).
  - `/lote/[id]` — Galeria com zoom, avisos/erratas, contato de visitação, tabela de itens com links diretos, notas pessoais e reprocessamento.
  - `/sync` — Painel para sincronizar editais, testar lotes parciais e disparar análises em lote.

---

## Stack Tecnológica

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Estilização:** Tailwind CSS v4 + Lucide Icons
- **Banco de Dados:** PostgreSQL 16 (Docker Compose) + Prisma ORM 6
- **Validação:** Zod
- **IA (Opcional / Free Tier):** Google Gemini API (`@google/genai`, modelo `gemini-2.5-flash`)

---

## Pré-requisitos

- **Node.js 20+** e **npm**
- **Docker Desktop** (para subir o PostgreSQL localmente sem custo)

---

## Como Rodar Localmente (Passo a Passo)

### 1. Clonar e instalar dependências
```bash
git clone https://github.com/lucaspaulaleal/leilao.git
cd leilao
npm install
```

### 2. Configurar variáveis de ambiente
Copie o arquivo de exemplo:
```bash
cp .env.example .env
```

Principais variáveis do `.env`:
- `DATABASE_URL`: já vem pronta para o PostgreSQL do `docker-compose.yml`.
- `GEMINI_API_KEY` *(opcional)*: chave gratuita do Google AI Studio (veja abaixo como gerar).
- `USER_UF` *(opcional)*: sua UF (ex: `SP`, `RJ`, `MG`) para marcar automaticamente a tag `OUTRO_ESTADO`.
- `LIQUIDITY_FACTOR` *(padrão `0.65`)*: fator conservador de revenda para o cálculo de margem.

### 3. Como gerar sua `GEMINI_API_KEY` gratuita (sem cartão de crédito)
1. Acesse [Google AI Studio](https://aistudio.google.com/apikey).
2. Faça login com sua conta Google.
3. Clique em **Create API key** e cole a chave em `GEMINI_API_KEY` no seu `.env`.
4. **Custo:** R$ 0,00 no Free Tier (não ative faturamento/billing). O código já aplica um intervalo de ~4,2s entre chamadas em lote para respeitar o limite gratuito por minuto.

### 4. Subir o PostgreSQL e criar as tabelas
Com o Docker Desktop aberto:
```bash
docker compose up -d
npx prisma migrate dev --name init
```

### 5. Iniciar a aplicação
```bash
npm run dev
```
Acesse:
- `http://localhost:3000/sync` — clique em **"Atualizar Lista de Editais do Portal"**, depois sincronize um edital (pode testar com limite `10`) e rode a análise.
- `http://localhost:3000` — explore e ordene os melhores lotes!

---

## Estrutura do Projeto

```text
├── docs/
│   └── ISSUES.md              # Etapas do projeto no formato de Issues
├── prisma/
│   └── schema.prisma          # Modelos Edital, Lote e ItemLote
├── src/
│   ├── app/
│   │   ├── api/               # Route Handlers (/sync/*, /analyze, /lotes/*, /editais)
│   │   ├── lote/[id]/         # Página de detalhes do lote
│   │   ├── sync/              # Painel de editais e sincronização
│   │   └── page.tsx           # Dashboard principal
│   ├── components/            # Navbar e componentes UI base
│   ├── lib/                   # Prisma singleton e utilitários
│   └── services/
│       ├── sle-sync.ts        # Sincronização em 2 níveis com API do SLE
│       ├── ai-analyzer.ts     # Análise com Gemini + fallback gratuito
│       └── pricing.ts         # URLs de comparação e cálculo de margem/ROI
├── SPEC.md                    # Especificação técnica e contratos da API
├── docker-compose.yml         # PostgreSQL 16 local
└── .env.example               # Modelo de variáveis de ambiente
```

---

## Fluxo de Branches e Documentação

- `main` — versão estável e documentada
- `dev` — integração das funcionalidades
- `feat/sle-analyzer` — implementação inicial completa das Etapas 1 a 5

Consulte [SPEC.md](./SPEC.md) para os contratos detalhados da API do SLE e [docs/ISSUES.md](./docs/ISSUES.md) para o roadmap por etapa.
