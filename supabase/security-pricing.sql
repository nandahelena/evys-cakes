-- Liga o RLS em pricing_items, SEM políticas: só a service role (servidor) lê e escreve.
-- NÃO rode sozinho: rode junto com o das outras tabelas, quando ativarmos o RLS no projeto.
-- Antes de rodar, configure SUPABASE_SERVICE_ROLE_KEY no servidor (Vercel e .env.local).
-- Sem ela, o servidor lê pricing_items com a chave pública, que passa a ser bloqueada, e o
-- orçamento volta a usar os preços fixos de lib/catalog.ts (fallback em getQuoteForOrder).

alter table pricing_items enable row level security;
