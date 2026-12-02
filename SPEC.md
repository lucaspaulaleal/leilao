# SPEC: Plataforma Pessoal de Análise de Leilões da Receita Federal (SLE Analyzer)

## 1. Objetivo
Aplicação web pessoal para sincronizar automaticamente editais e lotes do Sistema Leilão Eletrônico (SLE) da Receita Federal, estruturar descrições sujas com IA, estimar preços de mercado, destacar riscos (avisos/erratas) e rankear os lotes com melhor custo-benefício.

## 2. Stack Tecnológica (100% TypeScript)
- **Framework:** Next.js 15+ (App Router, TypeScript, Route Handlers / Server Actions)
- **UI:** Tailwind CSS + shadcn/ui + Lucide Icons
- **Banco de Dados:** PostgreSQL (via `docker-compose.yml`)
- **ORM:** Prisma
- **IA:** Google Gemini API (`@google/genai`, modelo `gemini-2.5-flash` com Structured Outputs)
- **Validação:** Zod

## 3. Contratos Reais da API do SLE (Pública, sem autenticação)
Usar sempre header `User-Agent: Mozilla/5.0`.
**Rate limit obrigatório:** máximo de **5 requisições simultâneas** + **300ms de delay** entre chamadas no endpoint de lote.

### 3.1. Descoberta de Editais
- **Endpoint:** `GET https://www25.receita.fazenda.gov.br/sle-sociedade/api/portal`
- **Campos relevantes:**
  - `situacoes[]`: Array contendo `{ codigoSituacao, label, lista[] }` (ex: `"Próximos Editais"`, `"Aberto para Proposta"`).
  - Cada item de `lista[]`:
    - `edle` (string, ex: `"100100/6/2026"`) -> Chave usada nos demais endpoints
    - `edital` (string, ex: `"0100100/0000006/2026"`)
    - `codigoSituacao` (int)
    - `permitePF` (boolean)
    - `orgao` (string)
    - `cidade` (string)
    - `dataInicioPropostas` (string, formato `"YYYY-MM-DD HH:mm"`)
    - `dataFimPropostas` (string)
    - `dataAberturaLances` (string)
    - `lotes` (int)

### 3.2. Detalhes do Edital e Resumo dos Lotes
- **Endpoint:** `GET https://www25.receita.fazenda.gov.br/sle-sociedade/api/edital/{edle}`
- **Campos relevantes:**
  - `edle`, `edital`, `situacao`, `permitePF`, `orgao`, `cidade`
  - `dataInicioPropostas`, `dataFimPropostas`, `dataClassificacao`, `dataAberturaLances`
  - `formaContato` (string - telefones/emails das unidades para visitação)
  - `dadosPublicacao` (string)
  - `listaLotes[]`: Array com todos os lotes do edital contendo:
    - `loleNrSq` (int)
    - `tipo` (string)
    - `situacaoLote` (int)
    - `valorMinimo` (number)
    - `valorAvaliacao` (number — **avaliação oficial da Receita**)
    - `permitePF` (boolean)
    - `nrAvisos` (int), `nrErratas` (int)
    - `imagens[]`

### 3.3. Detalhes Completos do Lote
- **Endpoint:** `GET https://www25.receita.fazenda.gov.br/sle-sociedade/api/lote/{edle}/{loleNrSq}`
- **Campos relevantes:**
  - `avisosErratas[]`: `{ data, codigoTipo, tipo, texto }`
  - `itensDetalhesLote[]`: `{ recintoArmazenador, nrReferencia, quantidade, unMedida, descricao }`
  - `imagens[]`: `{ imllNrSq, src, min, w, h }`

## 4. Modelagem do Banco de Dados (Prisma Schema)

### `Edital`
- `id`: String (`@id`, slug seguro para URL derivado de `edle`, ex: `"100100-6-2026"`)
- `edle`: String (`@unique`, valor original da API, ex: `"100100/6/2026"`)
- `codigoFormatado`: String
- `situacaoLabel`: String (ex: `"Aberto para Proposta"`, `"Próximos Editais"`)
- `orgao`: String
- `cidade`: String
- `permitePF`: Boolean
- `dataInicioPropostas`: DateTime?
- `dataFimPropostas`: DateTime?
- `dataClassificacao`: DateTime?
- `dataAberturaLances`: DateTime?
- `formaContato`: String?
- `totalLotes`: Int
- `ultimaSincronizacao`: DateTime
- `lotes`: `Lote[]`

### `Lote`
- `id`: String (`@id`, formato `"{editalId}_{loleNrSq}"`, sem barras para compatibilidade com rotas Next.js)
- `editalId`: String (FK -> `Edital.id`)
- `numero`: Int (`loleNrSq`)
- `tipo`: String
- `situacaoLote`: Int (`@default(0)`)
- `valorMinimo`: Float
- `valorAvaliacao`: Float? (vindo de `listaLotes` do `/api/edital`)
- `desagioOficialPct`: Float? (`(1 - valorMinimo / valorAvaliacao) * 100`)
- `permitePF`: Boolean
- `recintoPrincipal`: String? (primeiro `recintoArmazenador` de `itensDetalhesLote`)
- `uf`: String? (extraída via regex `/\/([A-Z]{2})\b/` do recinto)
- `nrAvisos`: Int
- `nrErratas`: Int
- `avisosJson`: Json
- `imagensJson`: Json
- `detalhesSincronizados`: Boolean (`@default(false)`)
- `statusAnalise`: Enum (`PENDENTE`, `PROCESSADO`, `ERRO`)
- `resumoIa`: String?
- `tagsRisco`: String[] (ex: `["APENAS_PJ", "AVARIADO", "OUTRO_ESTADO", "SUCATA"]`)
- `valorMercadoEstimado`: Float?
- `margemEstimada`: Float?
- `roiPercentual`: Float?
- `favorito`: Boolean (`@default(false)`)
- `notasPessoais`: String?
- `itens`: `ItemLote[]`

### `ItemLote`
- `id`: String (`@id`, `@default(cuid())`)
- `loteId`: String (FK -> `Lote.id`, `onDelete: Cascade`)
- `descricaoOriginal`: String
- `quantidade`: Float
- `unMedida`: String
- `recintoArmazenador`: String
- `marcaIa`: String?
- `modeloIa`: String?
- `termoBuscaLimpo`: String?
- `precoUnitarioEstimado`: Float?
- `urlMercadoLivre`: String?
- `urlGoogleShopping`: String?

## 5. Pipeline de Serviços

### 5.1. Sincronização em 2 Níveis (`src/services/sle-sync.ts`)
1. **Sync Portal (`syncPortal`):** Consome `/api/portal`, faz `upsert` de todos os `Edital` ativos/próximos e atualiza `situacaoLabel` e datas.
2. **Sync Edital (`syncEdital(edle, options)`):**
   - Consome `/api/edital/{edle}`, atualiza `formaContato` e faz `upsert` rápido de todos os lotes com `valorMinimo`, `valorAvaliacao`, `desagioOficialPct`, `permitePF`, `tipo` e `imagens`.
   - Em seguida, busca `/api/lote/{edle}/{loleNrSq}` (respeitando concorrência 5 + delay 300ms) para preencher `itensDetalhesLote`, `avisosErratas`, `recintoPrincipal` e `uf`. Aceitar parâmetro opcional `apenasPF: boolean` e `limite?: number` para economizar requisições.

### 5.2. Análise com Gemini (`src/services/ai-analyzer.ts`)
- Processa lotes com `detalhesSincronizados = true` e `statusAnalise = PENDENTE`.
- Usa `gemini-2.5-flash` (Free Tier) com JSON Schema estrito e controle de ritmo para:
  - Extrair `marcaIa`, `modeloIa` e `termoBuscaLimpo` de cada item (removendo `S/N`, números de série e `////`).
  - Estimar `precoUnitarioEstimado` conservador em BRL para o item (fallback gratuito caso a API do Mercado Livre retorne `403`).
  - Gerar `resumoIa` (1 frase objetiva).
  - Gerar `tagsRisco` analisando `avisosErratas`, `permitePF`, `USER_UF` (opcional) e `descricaoOriginal` (sinalizar: `APENAS_PJ`, `OUTRO_ESTADO`, `AVARIADO`, `SEM_TESTE`, `SUCATA`, `SEM_ACESSORIOS`).
- **Fallback sem chave (`GEMINI_API_KEY` ausente):** limpeza determinística via regex + tags de risco por regras locais, permitindo uso imediato sem custo.

### 5.3. Precificação (`src/services/pricing.ts`)
- Gera URLs de comparação para cada `ItemLote`:
  - Google Shopping: `https://www.google.com/search?tbm=shop&q={termoBuscaLimpo}`
  - Mercado Livre: `https://lista.mercadolivre.com.br/{termoBuscaLimpo}`
- Se `ML_ACCESS_TOKEN` estiver configurado (ou a API responder `200`), consulta `GET https://api.mercadolibre.com/sites/MLB/search?q={termoBuscaLimpo}&limit=10` e usa a **mediana** dos preços como `precoUnitarioEstimado`; caso contrário (ex: `403` sem auth), mantém a estimativa conservadora gerada pela IA.
- Calcula no `Lote`:
  - `valorMercadoEstimado = soma(precoUnitarioEstimado * quantidade)`
  - `margemEstimada = (valorMercadoEstimado * 0.65) - valorMinimo`
  - `roiPercentual = valorMinimo > 0 ? (margemEstimada / valorMinimo) * 100 : null`

## 6. Interface Web (Páginas)

### `/` — Dashboard de Lotes
- **Filtros:** Edital, UF/Recinto, Tipo de Lote, Apenas PF (`permitePF`), Apenas Favoritos, Ocultar Riscos Críticos, Faixa de Lance Mínimo, Data Limite de Proposta, Busca textual.
- **Ordenação:** Maior Margem Estimada, Maior ROI %, Maior Deságio Oficial, Menor Lance Mínimo, Próximo do Encerramento.
- **Cards:** Thumbnail (`min`), badges (`PF/PJ`, `UF`, `Avisos/Erratas`, `tagsRisco`), Lance Mínimo, Avaliação RFB, Valor de Mercado (IA/ML), Margem Estimada e botão Favoritar.

### `/lote/[id]` — Detalhes do Lote
- Galeria de imagens em alta resolução (`src`) com modal de zoom.
- Painel de **Avisos, Erratas e Contato do Edital** (`formaContato`) + link direto para o lote oficial no SLE (`https://www25.receita.fazenda.gov.br/sle-sociedade/portal/edital/{edle}/lote/{numero}`).
- Tabela de itens com: Qtd, Nome Limpo (IA), Descrição Original (expandível), Preço Unitário Estimado e botões de 1 clique para **Google Shopping** e **Mercado Livre**.
- Bloco de **Notas Pessoais** editável + botão **Reprocessar IA/Preços**.

### `/sync` — Painel de Editais e Sincronização
- Botão **"Atualizar Lista de Editais do Portal"** (chama `syncPortal`).
- Tabela com todos os editais do banco mostrando: Cidade, Situação, Fim das Propostas, Total de Lotes, Permite PF e botões por edital:
  - **"Sincronizar Lotes (Apenas PF)"** / **"Sincronizar Todos"** (com opção de limite para teste).
  - **"Analisar Pendentes (IA + Preços)"**.

## 7. Ordem de Execução (Para o Agente)
1. **Etapa 1 (Setup):** Criar projeto Next.js + Tailwind + shadcn/ui + `docker-compose.yml` (PostgreSQL) + `.env.example` + `prisma/schema.prisma` + migration inicial.
2. **Etapa 2 (Sync):** Implementar `sle-sync.ts` e rotas `/api/sync/portal` e `/api/sync/edital`. Validar puxando o portal real e 10 lotes do edital `100100/6/2026`.
3. **Etapa 3 (IA + Preços):** Implementar `ai-analyzer.ts`, `pricing.ts` e `/api/analyze`. Validar nos 10 lotes salvos.
4. **Etapa 4 (UI):** Construir `/sync`, `/` e `/lote/[id]`.
5. **Etapa 5 (Build):** Rodar `npm run build` e corrigir qualquer erro de tipagem.
