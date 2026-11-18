# Tabela de preços

A Evy edita os preços em **/dashboard/pricing** (aba "Preços"), sem desenvolvedor.

**Modelo de dados** (`supabase/migrations/pricing_items.sql`): um item do cardápio por linha. As colunas são `key` (id estável, igual ao id do carrinho), `label`, `description`, `category`, `unit` (`un` ou `kg`), `price` (R$ por unidade ou kg), `min_qty`, `step`, `min_group` (`doces`: o mínimo vale para a soma do grupo), `options` (massa e recheio, sem efeito no preço), `photo`, `essential`, `active` e `sort_order`. `updated_at` é atualizado por trigger. O seed é uma cópia exata de `lib/catalog.ts`.

**Regra de cálculo** (`lib/pricing-engine.ts`, função pura `calculateQuoteFromItems`): é a mesma de `lib/pricing.ts`. Subtotal = preço × quantidade, calculado em centavos. Há um mínimo por item e um mínimo de 50 doces no pedido todo. Bolo vai em múltiplos de 0,5 kg. A entrada é de 60%. O teste `npx tsx scripts/test-pricing.ts` compara 1263 pedidos com o seed contra o cálculo antigo, e todos dão o mesmo resultado.

**Fluxo:** `createOrder` (`app/actions.ts`) chama `getQuoteForOrder` (`lib/pricing-items.ts`). Essa função lê os itens ativos, com cache na tag `pricing` invalidado por `updateTag` a cada edição. Se a tabela falhar, ela usa os preços fixos de `lib/catalog.ts` e registra um log sem dados pessoais.

**Snapshot:** `quotes.breakdown.lines` guarda nome, quantidade, preço unitário e subtotal do momento do pedido. Por isso, mudar um preço não altera orçamentos já enviados.

**Editar item:** nome, descrição, valor, categoria, foto (lista fixa em `lib/pricing-photos.ts`) e sabores (grupos como Massa e Recheio, sem efeito no preço).

**Adicionar item:** use o formulário "Adicionar item" da tela. A `key` é gerada a partir de categoria + nome (sem acentos) e recebe um sufixo se já existir. Itens do seed (`essential`) só podem ter nome, descrição e valor editados, e nunca desativados.

**Segurança:** todo acesso a `pricing_items` fica no servidor (`lib/pricing-items.ts` com `server-only`, `lib/supabase-admin.ts` e as server actions de `app/dashboard/pricing/actions.ts`). O simulador recebe os itens como props.
> ⚠️ **Antes de ir para produção**, `pricing_items` precisa estar no conjunto de tabelas com RLS. Configure `SUPABASE_SERVICE_ROLE_KEY` no servidor e depois rode `supabase/security-pricing.sql`.

**O que falta**
- **Cardápio do site:** o cardápio, o carrinho e o checkout ainda mostram os preços fixos de `lib/catalog.ts`. Se a Evy mudar um preço, a cliente vê o valor antigo no carrinho e o novo no orçamento. Os itens novos não aparecem no site. Mudar sabores também tem esse problema: o servidor recusa sabores que a Evy removeu (e grupos renomeados), mas o site continua oferecendo as opções antigas. Esses arquivos são de outra frente.
- **Fase 2:** extras que a cliente seleciona no pedido.
- **Histórico de alterações** de preço (quem mudou, quando, valor anterior).
- **Preços por data** (ex.: Natal, Páscoa) e edição de mínimo, passo e opções dos itens existentes.
