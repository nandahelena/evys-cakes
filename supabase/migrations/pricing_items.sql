-- Tabela de preços editável pela Evy no painel (/dashboard/pricing).
-- Como rodar: cole este arquivo inteiro no SQL Editor do Supabase, uma vez.
-- O seed abaixo é uma cópia exata de lib/catalog.ts (Cardápio 2026) e é conferido por scripts/test-pricing.ts.
-- Pode rodar de novo sem duplicar: o seed usa "on conflict (key) do nothing" (não sobrescreve preços já editados).

create table if not exists pricing_items (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,             -- id estável do item; igual ao id do catálogo, usado no carrinho
  label text not null,                  -- nome exibido (pt-BR)
  description text,
  category text not null,               -- categoria do cardápio, ex.: 'Doces tradicionais'
  unit text not null check (unit in ('un', 'kg')),
  price numeric not null check (price >= 0),   -- R$ por unidade ou por kg
  min_qty numeric not null default 1 check (min_qty > 0),
  step numeric not null default 1 check (step > 0),
  min_group text check (min_group in ('doces')), -- o mínimo vale para a soma do grupo
  options jsonb,                        -- escolhas sem efeito no preço: [{ name, choices[] }]
  photo text,
  essential boolean not null default false,     -- itens do cardápio do site: não podem ser desativados
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function pricing_items_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pricing_items_updated_at on pricing_items;
create trigger pricing_items_updated_at before update on pricing_items
  for each row execute function pricing_items_touch_updated_at();

-- RLS: o projeto está com RLS desligado (ver schema.sql). Para ligar, rode supabase/security-pricing.sql.

insert into pricing_items (key, label, category, unit, price, min_qty, step, min_group, options, photo, essential, sort_order) values
  ('doces-tradicionais-brigadeiro', 'Brigadeiro', 'Doces tradicionais', 'un', 1.45, 1, 10, 'doces', null, '/fotos/brigadeiro-azul.jpg', true, 10),
  ('doces-tradicionais-beijinho', 'Beijinho', 'Doces tradicionais', 'un', 1.45, 1, 10, 'doces', null, '/fotos/brigadeiro-azul.jpg', true, 20),
  ('doces-tradicionais-ninho', 'Ninho', 'Doces tradicionais', 'un', 1.45, 1, 10, 'doces', null, '/fotos/brigadeiro-azul.jpg', true, 30),
  ('doces-tradicionais-dois-amores', 'Dois amores', 'Doces tradicionais', 'un', 1.45, 1, 10, 'doces', null, '/fotos/brigadeiro-azul.jpg', true, 40),
  ('doces-tradicionais-prestigio', 'Prestígio', 'Doces tradicionais', 'un', 1.45, 1, 10, 'doces', null, '/fotos/brigadeiro-azul.jpg', true, 50),
  ('doces-gourmet-ninho-com-nutella', 'Ninho com Nutella', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 60),
  ('doces-gourmet-maracuja', 'Maracujá', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 70),
  ('doces-gourmet-churros', 'Churros', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 80),
  ('doces-gourmet-ferrero-rocher', 'Ferrero Rocher', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 90),
  ('doces-gourmet-brigadeiro', 'Brigadeiro', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 100),
  ('doces-gourmet-bicho-de-pe-com-nutella', 'Bicho de pé com Nutella', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 110),
  ('doces-gourmet-romeu-e-julieta', 'Romeu e Julieta', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 120),
  ('doces-gourmet-oreo', 'Oreo', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 130),
  ('doces-gourmet-confete', 'Confete', 'Doces gourmet', 'un', 1.9, 1, 10, 'doces', null, '/fotos/flor-magenta.jpg', true, 140),
  ('cupcake-cupcake', 'Cupcake', 'Cupcake', 'un', 4, 12, 6, null, '[{"name":"Massa","choices":["Chocolate","Baunilha","Cenoura"]},{"name":"Recheio","choices":["Ninho","Brigadeiro","Coco","Doce de leite"]}]'::jsonb, '/fotos/cupcake.jpg', true, 150),
  ('surpresa-de-uva-surpresa-de-uva', 'Surpresa de uva', 'Surpresa de uva', 'un', 2.5, 30, 10, null, null, '/fotos/surpresa-de-uva.jpg', true, 160),
  ('mini-pao-de-mel-mini-pao-de-mel', 'Mini pão de mel', 'Mini pão de mel', 'un', 4, 15, 5, null, '[{"name":"Recheio","choices":["Ninho","Brigadeiro","Coco","Doce de leite"]}]'::jsonb, '/fotos/mini-pao-de-mel.jpg', true, 170),
  ('bolos-de-massa-baunilha-bolo-baunilha-maracuja', 'Bolo baunilha · Maracujá', 'Bolos de massa baunilha', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 180),
  ('bolos-de-massa-baunilha-bolo-baunilha-abacaxi-com-creme-de-coco', 'Bolo baunilha · Abacaxi com creme de coco', 'Bolos de massa baunilha', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 190),
  ('bolos-de-massa-baunilha-bolo-baunilha-abacaxi-com-ninho', 'Bolo baunilha · Abacaxi com ninho', 'Bolos de massa baunilha', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 200),
  ('bolos-de-massa-baunilha-bolo-baunilha-beijinho', 'Bolo baunilha · Beijinho', 'Bolos de massa baunilha', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 210),
  ('bolos-de-massa-baunilha-bolo-baunilha-brigadeiro-branco', 'Bolo baunilha · Brigadeiro branco', 'Bolos de massa baunilha', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 220),
  ('bolos-de-massa-baunilha-bolo-baunilha-ninho-trufado', 'Bolo baunilha · Ninho trufado', 'Bolos de massa baunilha', 'kg', 92, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 230),
  ('bolos-de-massa-baunilha-bolo-baunilha-ninho-com-morangos', 'Bolo baunilha · Ninho com morangos', 'Bolos de massa baunilha', 'kg', 92, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 240),
  ('bolos-de-massa-baunilha-bolo-baunilha-brigadeiro-branco-com-morangos', 'Bolo baunilha · Brigadeiro branco com morangos', 'Bolos de massa baunilha', 'kg', 92, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 250),
  ('bolos-de-massa-chocolate-bolo-chocolate-maracuja-trufado', 'Bolo chocolate · Maracujá trufado', 'Bolos de massa chocolate', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 260),
  ('bolos-de-massa-chocolate-bolo-chocolate-mousse-de-chocolate', 'Bolo chocolate · Mousse de chocolate', 'Bolos de massa chocolate', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 270),
  ('bolos-de-massa-chocolate-bolo-chocolate-sensacao', 'Bolo chocolate · Sensação', 'Bolos de massa chocolate', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 280),
  ('bolos-de-massa-chocolate-bolo-chocolate-brigadeiro', 'Bolo chocolate · Brigadeiro', 'Bolos de massa chocolate', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 290),
  ('bolos-de-massa-chocolate-bolo-chocolate-prestigio', 'Bolo chocolate · Prestígio', 'Bolos de massa chocolate', 'kg', 90, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 300),
  ('bolos-de-massa-chocolate-bolo-chocolate-mousse-meio-amargo', 'Bolo chocolate · Mousse meio amargo', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 310),
  ('bolos-de-massa-chocolate-bolo-chocolate-ninho-trufado', 'Bolo chocolate · Ninho trufado', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 320),
  ('bolos-de-massa-chocolate-bolo-chocolate-dois-amores', 'Bolo chocolate · Dois amores', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 330),
  ('bolos-de-massa-chocolate-bolo-chocolate-ninho-com-morangos', 'Bolo chocolate · Ninho com morangos', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 340),
  ('bolos-de-massa-chocolate-bolo-chocolate-trufado', 'Bolo chocolate · Trufado', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 350),
  ('bolos-de-massa-chocolate-bolo-chocolate-ovomaltine', 'Bolo chocolate · Ovomaltine', 'Bolos de massa chocolate', 'kg', 95, 1.5, 0.5, null, null, '/fotos/bolo-felicidades.jpg', true, 360)
on conflict (key) do nothing;
