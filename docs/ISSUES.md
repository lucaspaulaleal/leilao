# Issues e Roadmap de Implementação (SLE Analyzer)

Este arquivo documenta as etapas do projeto no formato de Issues para rastreabilidade (pode ser importado diretamente para o GitHub Issues).

---

## Issue #1: Setup Inicial, Infraestrutura e Banco de Dados (Etapa 1)
**Labels:** `setup`, `database`, `infra`
**Objetivo:** Estruturar a base 100% TypeScript com Next.js App Router, Tailwind CSS, shadcn/ui, Docker (PostgreSQL) e Prisma ORM.
**Critérios de Aceite:**
- [ ] Projeto Next.js + TypeScript + Tailwind CSS configurado
- [ ] `docker-compose.yml` com PostgreSQL 16 funcional e `.env.example` documentado
- [ ] `prisma/schema.prisma` com models `Edital`, `Lote`, `ItemLote` e enum `StatusAnalise`
- [ ] Migration inicial aplicada sem erros

---

## Issue #2: Serviço de Sincronização em 2 Níveis com a API do SLE (Etapa 2)
**Labels:** `backend`, `sync`, `api`
**Objetivo:** Implementar `src/services/sle-sync.ts` e as rotas `/api/sync/portal` e `/api/sync/edital` respeitando o rate limit (máx. 5 requisições simultâneas + 300ms de delay).
**Critérios de Aceite:**
- [ ] `syncPortal()` consome `/sle-sociedade/api/portal` e faz upsert de editais
- [ ] `syncEdital(edle, { apenasPF, limite })` consome `/api/edital/{edle}` e `/api/lote/{edle}/{loleNrSq}`
- [ ] Detecção de novos avisos/erratas (`nrAvisos` / `nrErratas`) para re-sincronização automática
- [ ] Validação real com o portal e 10 lotes de um edital ativo

---

## Issue #3: Análise Inteligente (Gemini + Fallback Gratuito) e Precificação (Etapa 3)
**Labels:** `ai`, `pricing`, `backend`
**Objetivo:** Implementar `src/services/ai-analyzer.ts`, `src/services/pricing.ts` e a rota `/api/analyze` com custo zero.
**Critérios de Aceite:**
- [ ] `ai-analyzer.ts` usa `@google/genai` (`gemini-2.5-flash`) com Structured Outputs (Zod/JSON Schema) quando `GEMINI_API_KEY` está configurada
- [ ] Fallback determinístico gratuito (regex + regras locais) quando `GEMINI_API_KEY` não está configurada
- [ ] `pricing.ts` gera links de 1 clique para Google Shopping e Mercado Livre, consulta ML se houver token/200 OK ou usa estimativa conservadora da IA
- [ ] Cálculo de `valorMercadoEstimado`, `margemEstimada` e `roiPercentual` protegido contra divisão por zero

---

## Issue #4: Interface Web — Painel de Sync, Dashboard e Detalhes do Lote (Etapa 4)
**Labels:** `frontend`, `ui`, `ux`
**Objetivo:** Construir as páginas `/sync`, `/` e `/lote/[id]` com foco em descobrir rapidamente os lotes mais vantajosos.
**Critérios de Aceite:**
- [ ] `/sync`: listagem de editais, botões de sync (Apenas PF / Todos / Limite) e disparo de análise
- [ ] `/`: dashboard com filtros (Edital, UF, PF, Favoritos, Riscos, Faixa de Lance, Busca) e ordenação (Margem, ROI, Deságio Oficial, Menor Lance, Encerramento)
- [ ] `/lote/[id]`: galeria de imagens com zoom, avisos/erratas, contato do edital, tabela de itens com links 1-clique, notas pessoais e reprocessamento

---

## Issue #5: Documentação, Segurança, Build e Publicação (Etapa 5)
**Labels:** `docs`, `qa`, `release`
**Objetivo:** Garantir código limpo, build sem erros de tipagem, documentação completa (`README.md`) e fluxo de branches (`main` / `dev` / feature).
**Critérios de Aceite:**
- [ ] `npm run build` e `npm run lint` executados com sucesso
- [ ] `README.md` completo explicando arquitetura, setup local, como gerar chave gratuita do Gemini e uso da plataforma
- [ ] Commits atômicos e organizados nas branches `feat/sle-analyzer` -> `dev` -> `main`
