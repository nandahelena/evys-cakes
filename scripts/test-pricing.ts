// Confere que o motor novo (lib/pricing-engine.ts), alimentado com o SEED de supabase/migrations/pricing_items.sql,
// dá exatamente o mesmo resultado do cálculo antigo (lib/pricing.ts) numa grade de pedidos.
// Rodar: npx tsx scripts/test-pricing.ts
import { deepStrictEqual } from 'node:assert';
import { readFileSync } from 'node:fs';
import { PRODUCTS } from '../lib/catalog.ts';
import { calculateQuote } from '../lib/pricing.ts';
import { calculateQuoteFromItems, PricingConfigError, type PricingItem } from '../lib/pricing-engine.ts';
import type { CartLine } from '../lib/types.ts';

// --- lê o seed do SQL (um item por linha: ('key', 'label', ...)) ---
type Value = string | number | boolean | null | unknown[];
function parseTuple(src: string): Value[] {
  const out: Value[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === ',') { i++; continue; }
    if (c === "'") {
      let s = '';
      i++;
      while (i < src.length) {
        if (src[i] === "'" && src[i + 1] === "'") { s += "'"; i += 2; continue; }
        if (src[i] === "'") { i++; break; }
        s += src[i++];
      }
      if (src.startsWith('::jsonb', i)) { i += 7; out.push(JSON.parse(s)); } else out.push(s);
      continue;
    }
    const m = /^[^,]+/.exec(src.slice(i))!;
    const tok = m[0].trim();
    out.push(tok === 'null' ? null : tok === 'true' ? true : tok === 'false' ? false : Number(tok));
    i += m[0].length;
  }
  return out;
}

const sql = readFileSync(new URL('../supabase/migrations/pricing_items.sql', import.meta.url), 'utf8');
const seed: PricingItem[] = sql
  .split(/\r?\n/)
  .filter((l) => /^\s*\('/.test(l))
  .map((l) => {
    const [key, label, category, unit, price, minQty, step, minGroup, options, photo, essential, sortOrder] = parseTuple(
      l.trim().replace(/^\(/, '').replace(/\),?$/, ''),
    );
    return {
      key, label, description: null, category, unit, price, minQty, step, minGroup, options, photo, essential,
      active: true, sortOrder,
    } as PricingItem;
  });

let failures = 0;
let checks = 0;
function check(name: string, cart: CartLine[], partial = false) {
  checks++;
  const before = calculateQuote(cart, { partial });
  const after = calculateQuoteFromItems(cart, seed, { partial });
  try {
    deepStrictEqual(after, before);
  } catch {
    failures++;
    console.log(`DIFERENTE: ${name}\n  antigo: ${before.total} ${before.errors.join(' | ')}\n  novo:   ${after.total} ${after.errors.join(' | ')}`);
  }
}

// 1) O seed tem os mesmos itens, na mesma ordem, do catálogo.
deepStrictEqual(seed.map((s) => s.key), PRODUCTS.map((p) => p.id));
console.log(`Seed: ${seed.length} itens, iguais ao catálogo (${PRODUCTS.length}).`);

// 2) Grade: cada produto em várias quantidades, com e sem escolhas.
const fullChoice = (p: (typeof PRODUCTS)[number]) =>
  p.options ? Object.fromEntries(p.options.map((o) => [o.name, o.choices[0]])) : undefined;
for (const p of PRODUCTS) {
  const qtys = [p.min, p.min + p.step, p.min * 3, 50, 100, 0.5, 1, 1.7, p.min - p.step, 5001];
  for (const qty of qtys) {
    for (const partial of [false, true]) {
      check(`${p.id} x${qty}`, [{ id: p.id, qty, choice: fullChoice(p) }], partial);
      if (p.options) check(`${p.id} x${qty} sem escolha`, [{ id: p.id, qty }], partial);
    }
  }
}

// 3) Pedidos combinados (pseudoaleatórios, sempre os mesmos).
let seedN = 42;
const rand = () => ((seedN = (seedN * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
for (let n = 0; n < 500; n++) {
  const size = 1 + Math.floor(rand() * 5);
  const cart: CartLine[] = Array.from({ length: size }, () => {
    const p = PRODUCTS[Math.floor(rand() * PRODUCTS.length)];
    const qty = p.min + p.step * Math.floor(rand() * 20);
    return { id: p.id, qty, choice: fullChoice(p) };
  });
  check(`combinado #${n}`, cart);
}

// 4) Casos de borda.
check('vazio', []);
check('item inexistente', [{ id: 'nao-existe', qty: 10 }]);
check('doces abaixo do mínimo somado', [{ id: PRODUCTS[0].id, qty: 30 }, { id: PRODUCTS[6].id, qty: 10 }]);

// 5) Sem itens ativos: erro tipado.
try {
  calculateQuoteFromItems([{ id: PRODUCTS[0].id, qty: 50 }], seed.map((s) => ({ ...s, active: false })));
  failures++;
  console.log('DIFERENTE: esperava PricingConfigError sem itens ativos');
} catch (e) {
  if (!(e instanceof PricingConfigError)) { failures++; console.log('DIFERENTE: erro de outro tipo', e); }
}

console.log(`${checks} pedidos comparados. ${failures === 0 ? 'Todos IDÊNTICOS.' : `${failures} diferença(s).`}`);
process.exit(failures === 0 ? 0 : 1);
