import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { calculateQuote } from './pricing';
import { calculateQuoteFromItems, PricingConfigError, type PricingItem, type QuoteResult } from './pricing-engine';
import { supabaseAdmin } from './supabase-admin';
import type { CartLine } from './types';

// Todo acesso a pricing_items passa por aqui ou por server actions: nunca pelo navegador.
export const PRICING_TAG = 'pricing';

const COLUMNS =
  'id, key, label, description, category, unit, price, min_qty, step, min_group, options, photo, essential, active, sort_order';

type Row = {
  id: string;
  key: string;
  label: string;
  description: string | null;
  category: string;
  unit: 'un' | 'kg';
  price: number | string;
  min_qty: number | string;
  step: number | string;
  min_group: 'doces' | null;
  options: PricingItem['options'];
  photo: string | null;
  essential: boolean;
  active: boolean;
  sort_order: number;
};

const toItem = (r: Row): PricingItem => ({
  id: r.id,
  key: r.key,
  label: r.label,
  description: r.description,
  category: r.category,
  unit: r.unit,
  price: Number(r.price),
  minQty: Number(r.min_qty),
  step: Number(r.step),
  minGroup: r.min_group,
  options: r.options,
  photo: r.photo,
  essential: r.essential,
  active: r.active,
  sortOrder: r.sort_order,
});

async function readItems(onlyActive: boolean): Promise<PricingItem[]> {
  let query = supabaseAdmin().from('pricing_items').select(COLUMNS);
  if (onlyActive) query = query.eq('active', true);
  const { data, error } = await query.order('sort_order').order('label');
  if (error) throw new Error(`pricing_items: ${error.code ?? 'erro de leitura'}`); // erro não fica em cache
  return (data as Row[]).map(toItem);
}

/** Itens ativos, em cache com a tag 'pricing'. As actions do painel chamam updateTag('pricing') ao salvar. */
export async function getActivePricingItems(): Promise<PricingItem[]> {
  'use cache';
  cacheTag(PRICING_TAG);
  cacheLife('hours'); // rede de segurança se alguém editar direto no Supabase
  return readItems(true);
}

/** Todos os itens (inclusive desativados), sem cache: é a tela de edição. */
export async function getAllPricingItems(): Promise<PricingItem[]> {
  return readItems(false);
}

/** Orçamento com os preços do banco; se a tabela falhar, cai para os preços fixos de lib/catalog.ts. */
export async function getQuoteForOrder(cart: CartLine[]): Promise<QuoteResult> {
  try {
    return calculateQuoteFromItems(cart, await getActivePricingItems());
  } catch (e) {
    // Sem dados pessoais no log: só o motivo.
    const reason = e instanceof PricingConfigError ? 'config' : e instanceof Error ? e.message : 'desconhecido';
    console.warn(`[pricing] usando preços fixos do catálogo (motivo: ${reason})`);
    return calculateQuote(cart);
  }
}
