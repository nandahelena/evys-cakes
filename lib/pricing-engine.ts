// Motor de preço PURO (sem banco): mesma regra de lib/pricing.ts, mas com a lista de preços recebida por parâmetro.
// Roda no servidor (orçamento gravado) e no simulador do painel. lib/pricing.ts continua intacto como fallback.
import { DOCES_MIN, ENTRADA_PCT } from './catalog.ts';
import type { Product } from './catalog.ts';
import type { QuoteLine } from './pricing.ts';
import type { CartLine } from './types.ts';

export type PricingOption = { name: string; choices: string[] };

export type PricingItem = {
  id?: string;
  key: string;
  label: string;
  description: string | null;
  category: string;
  unit: 'un' | 'kg';
  price: number;
  minQty: number;
  step: number;
  minGroup: 'doces' | null;
  options: PricingOption[] | null;
  photo: string | null;
  essential: boolean;
  active: boolean;
  sortOrder: number;
};

/** A tabela de preços não permite calcular (ex.: nenhum item ativo). Quem chama cai para o cálculo antigo. */
export class PricingConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PricingConfigError';
  }
}

const MAX_QTY = 5000;
const fmtQty = (n: number) => String(n).replace('.', ',');

/** Converte um produto do catálogo fixo no formato da tabela (usado no teste de equivalência). */
export function productToPricingItem(p: Product, sortOrder = 0): PricingItem {
  return {
    key: p.id,
    label: p.name,
    description: null,
    category: p.category,
    unit: p.unit,
    price: p.price,
    minQty: p.min,
    step: p.step,
    minGroup: p.minGroup ?? null,
    options: p.options ?? null,
    photo: p.photo ?? null,
    essential: true,
    active: true,
    sortOrder,
  };
}

/**
 * Calcula o orçamento a partir dos itens do carrinho e da tabela de preços recebida.
 * Devolve o mesmo formato de calculateQuote. As linhas do breakdown são um SNAPSHOT (nome, preço unitário e
 * subtotal do momento), então um orçamento gravado não muda se a Evy alterar os preços depois.
 */
export function calculateQuoteFromItems(cart: CartLine[], items: PricingItem[], opts: { partial?: boolean } = {}) {
  const active = items.filter((i) => i.active);
  if (active.length === 0) throw new PricingConfigError('Nenhum item ativo na tabela de preços.');
  const byKey = new Map(active.map((i) => [i.key, i]));
  const inactive = new Set(items.filter((i) => !i.active).map((i) => i.key));

  const errors: string[] = [];
  const lines: QuoteLine[] = [];
  let totalCents = 0;
  let doces = 0;

  for (const it of cart) {
    if (!(it.qty > 0)) continue;
    const p = byKey.get(it.id);
    if (!p) {
      errors.push(inactive.has(it.id) ? 'Um dos itens escolhidos não está disponível no momento.' : 'Item inexistente no cardápio.');
      continue;
    }
    const okQty = it.qty <= MAX_QTY && (p.unit === 'kg' ? Number.isInteger(it.qty * 2) : Number.isInteger(it.qty));
    if (!okQty) {
      errors.push(`Quantidade inválida: ${p.label}.`);
      continue;
    }

    const picked: string[] = [];
    for (const opt of p.options ?? []) {
      const v = it.choice?.[opt.name];
      if (!v || !opt.choices.includes(v)) errors.push(`Escolha ${opt.name.toLowerCase()} de ${p.label.toLowerCase()}.`);
      else picked.push(`${opt.name.toLowerCase()} ${v.toLowerCase()}`);
    }

    if (p.minGroup === 'doces') doces += it.qty;
    else if (it.qty < p.minQty) errors.push(`${p.label}: mínimo de ${fmtQty(p.minQty)} ${p.unit}.`);

    const subtotalCents = Math.round(p.price * 100 * it.qty);
    totalCents += subtotalCents;
    lines.push({
      id: p.key,
      name: p.label,
      qty: it.qty,
      unit: p.unit,
      unitPrice: p.price,
      subtotal: subtotalCents / 100,
      choice: picked.length ? picked.join(' · ') : undefined,
      photo: p.photo ?? undefined,
    });
  }

  if (!opts.partial) {
    if (doces > 0 && doces < DOCES_MIN) errors.push(`Doces: mínimo de ${DOCES_MIN} no pedido todo (faltam ${DOCES_MIN - doces}).`);
    if (lines.length === 0) errors.push('Escolha ao menos um item.');
  }

  const entradaCents = Math.round(totalCents * ENTRADA_PCT);
  return {
    ok: errors.length === 0,
    errors,
    lines,
    total: totalCents / 100,
    entrada: entradaCents / 100,
    restante: (totalCents - entradaCents) / 100,
    breakdown: { lines, entradaPct: ENTRADA_PCT },
  };
}

export type QuoteResult = ReturnType<typeof calculateQuoteFromItems>;
