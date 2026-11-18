'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';
import { hasSession } from '@/lib/dashboard/auth';
import { PHOTO_SRCS } from '@/lib/pricing-photos';
import { PRICING_TAG } from '@/lib/pricing-items';
import { supabaseAdmin } from '@/lib/supabase-admin';

export type PricingResult = { ok: true; message: string } | { ok: false; error: string };

const MAX_PRICE = 10_000;
const noHtml = (s: string) => !/[<>]/.test(s);

/** "1,45", "R$ 1,45" ou "1.45" viram 1.45. Texto inválido vira NaN (o zod recusa). */
function parseMoney(raw: unknown): number {
  const s = String(raw ?? '').replace(/R\$|\s/g, '');
  if (!/^\d+([.,]\d{1,2})?$/.test(s)) return Number.NaN;
  return Number(s.replace(',', '.'));
}
function parseQty(raw: unknown): number {
  const s = String(raw ?? '').trim();
  return /^\d+([.,]\d)?$/.test(s) ? Number(s.replace(',', '.')) : Number.NaN;
}

const label = z
  .string()
  .trim()
  .min(2, 'O nome precisa ter de 2 a 60 caracteres.')
  .max(60, 'O nome precisa ter de 2 a 60 caracteres.')
  .refine(noHtml, 'O nome não pode ter os caracteres < ou >.');
const description = z
  .string()
  .trim()
  .max(200, 'A descrição pode ter até 200 caracteres.')
  .refine(noHtml, 'A descrição não pode ter os caracteres < ou >.')
  .transform((s) => s || null);
const price = z
  .number({ error: 'Informe o valor em reais, por exemplo 4,50.' })
  .refine((n) => Number.isFinite(n), 'Informe o valor em reais, por exemplo 4,50.')
  .min(0, 'O valor não pode ser negativo.')
  .max(MAX_PRICE, `O valor máximo é R$ ${MAX_PRICE.toLocaleString('pt-BR')}.`);

const category = z
  .string()
  .trim()
  .min(2, 'A categoria precisa ter de 2 a 40 caracteres.')
  .max(40, 'A categoria precisa ter de 2 a 40 caracteres.')
  .refine(noHtml, 'A categoria não pode ter os caracteres < ou >.');

const photo = z
  .string()
  .transform((s) => s || null)
  .refine((s) => s === null || PHOTO_SRCS.includes(s), 'Escolha uma das fotos da lista.');

// Sabores: grupos como "Massa" e "Recheio", cada um com as escolhas da cliente. Não mudam o preço.
const optionText = (what: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Preencha ${what}.`)
    .max(max, `${what[0].toUpperCase()}${what.slice(1)} pode ter até ${max} caracteres.`)
    .refine(noHtml, 'Os sabores não podem ter os caracteres < ou >.');
const options = z
  .array(
    z.object({
      name: optionText('o nome do grupo de sabores', 30),
      choices: z
        .array(optionText('cada sabor', 40))
        .min(1, 'Cada grupo de sabores precisa de pelo menos uma opção.')
        .max(20, 'Cada grupo pode ter até 20 sabores.')
        .refine((cs) => new Set(cs.map((c) => c.toLowerCase())).size === cs.length, 'Há sabores repetidos no mesmo grupo.'),
    }),
  )
  .max(4, 'Use no máximo 4 grupos de sabores.')
  .refine((gs) => new Set(gs.map((g) => g.name.toLowerCase())).size === gs.length, 'Há grupos de sabores com o mesmo nome.')
  .transform((gs) => (gs.length ? gs : null));

const UpdateSchema = z.object({ id: z.uuid(), label, description, price, category, photo, options });

const CreateSchema = z
  .object({
    label,
    description,
    category,
    unit: z.enum(['un', 'kg'], { error: 'Escolha se o preço é por unidade ou por kg.' }),
    price,
    minQty: z.number().refine((n) => Number.isFinite(n) && n > 0 && n <= 5000, 'Informe o pedido mínimo (maior que zero).'),
    step: z.number().refine((n) => Number.isFinite(n) && n > 0 && n <= 1000, 'Informe de quanto em quanto a quantidade sobe.'),
  })
  .superRefine((v, ctx) => {
    // O cálculo aceita kg em múltiplos de 0,5 e unidades inteiras.
    const ok = (n: number) => (v.unit === 'kg' ? Number.isInteger(n * 2) : Number.isInteger(n));
    if (!ok(v.minQty) || !ok(v.step))
      ctx.addIssue({ code: 'custom', message: v.unit === 'kg' ? 'Use múltiplos de 0,5 kg.' : 'Use números inteiros de unidades.' });
  });

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? 'Confira os campos.';
const SESSION_EXPIRED: PricingResult = { ok: false, error: 'Sua sessão expirou. Entre de novo.' };
const DB_ERROR: PricingResult = { ok: false, error: 'Não foi possível salvar agora. Tente de novo em instantes.' };

function refresh() {
  updateTag(PRICING_TAG); // orçamentos novos já usam o valor salvo
  revalidatePath('/dashboard/pricing');
}

export type PricingItemUpdate = {
  id: string;
  label: string;
  description: string;
  price: string;
  category: string;
  photo: string;
  options: { name: string; choices: string[] }[];
};

export async function updatePricingItem(input: PricingItemUpdate): Promise<PricingResult> {
  if (!(await hasSession())) return SESSION_EXPIRED;
  const parsed = UpdateSchema.safeParse({ ...input, price: parseMoney(input.price) });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const { id, ...fields } = parsed.data;
  const db = supabaseAdmin();
  const current = await db.from('pricing_items').select('category, sort_order').eq('id', id).maybeSingle();
  if (current.error || !current.data) return DB_ERROR;

  // Mudou de categoria: vai para o fim da nova (ou para o fim da lista, se a categoria for nova).
  let sortOrder = current.data.sort_order;
  if (fields.category !== current.data.category) {
    const target = await db.from('pricing_items').select('sort_order').eq('category', fields.category);
    const all = await db.from('pricing_items').select('sort_order').order('sort_order', { ascending: false }).limit(1);
    if (target.error || all.error) return DB_ERROR;
    sortOrder = target.data.length
      ? Math.max(...target.data.map((r) => r.sort_order)) + 1
      : (all.data[0]?.sort_order ?? 0) + 10;
  }

  const { error } = await db
    .from('pricing_items')
    .update({ ...fields, sort_order: sortOrder })
    .eq('id', id);
  if (error) return DB_ERROR;
  refresh();
  return { ok: true, message: 'Item salvo. Vale para os próximos orçamentos.' };
}

export async function setPricingItemActive(input: { id: string; active: boolean }): Promise<PricingResult> {
  if (!(await hasSession())) return SESSION_EXPIRED;
  const parsed = z.object({ id: z.uuid(), active: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Item inválido.' };

  const db = supabaseAdmin();
  const { data, error } = await db.from('pricing_items').select('essential').eq('id', parsed.data.id).maybeSingle();
  if (error || !data) return DB_ERROR;
  if (data.essential && !parsed.data.active)
    return { ok: false, error: 'Itens do cardápio do site não podem ser desativados. Você pode mudar o valor.' };

  const upd = await db.from('pricing_items').update({ active: parsed.data.active }).eq('id', parsed.data.id);
  if (upd.error) return DB_ERROR;
  refresh();
  return { ok: true, message: parsed.data.active ? 'Item ativado.' : 'Item desativado.' };
}

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export async function createPricingItem(input: {
  label: string;
  description: string;
  category: string;
  unit: string;
  price: string;
  minQty: string;
  step: string;
}): Promise<PricingResult> {
  if (!(await hasSession())) return SESSION_EXPIRED;
  const parsed = CreateSchema.safeParse({
    ...input,
    price: parseMoney(input.price),
    minQty: parseQty(input.minQty),
    step: parseQty(input.step),
  });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const v = parsed.data;

  const db = supabaseAdmin();
  // key estável: mesmo formato do catálogo (categoria-nome, sem acentos), com sufixo se já existir.
  const base = slug(`${v.category}-${v.label}`) || 'item';
  const [similar, sameCategory] = await Promise.all([
    db.from('pricing_items').select('key').like('key', `${base}%`), // base só tem [a-z0-9-]
    db.from('pricing_items').select('sort_order').eq('category', v.category),
  ]);
  if (similar.error || sameCategory.error) return DB_ERROR;
  const keys = new Set(similar.data.map((r) => r.key));
  let key = base;
  for (let n = 2; keys.has(key); n++) key = `${base}-${n}`;

  // Entra no fim da categoria; categoria nova vai para o fim da lista.
  const inCategory = sameCategory.data.map((r) => r.sort_order);
  let sortOrder: number;
  if (inCategory.length) sortOrder = Math.max(...inCategory) + 1;
  else {
    const last = await db.from('pricing_items').select('sort_order').order('sort_order', { ascending: false }).limit(1);
    if (last.error) return DB_ERROR;
    sortOrder = (last.data[0]?.sort_order ?? 0) + 10;
  }

  const { error } = await db.from('pricing_items').insert({
    key,
    label: v.label,
    description: v.description,
    category: v.category,
    unit: v.unit,
    price: v.price,
    min_qty: v.minQty,
    step: v.step,
    sort_order: sortOrder,
  });
  if (error) return error.code === '23505' ? { ok: false, error: 'Já existe um item com esse nome. Tente outro.' } : DB_ERROR;
  refresh();
  return { ok: true, message: 'Item adicionado.' };
}

/** Troca a posição do item com o vizinho dentro da mesma categoria. */
export async function movePricingItem(input: { id: string; direction: 'up' | 'down' }): Promise<PricingResult> {
  if (!(await hasSession())) return SESSION_EXPIRED;
  const parsed = z.object({ id: z.uuid(), direction: z.enum(['up', 'down']) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Item inválido.' };

  const db = supabaseAdmin();
  const me = await db.from('pricing_items').select('category').eq('id', parsed.data.id).maybeSingle();
  if (me.error || !me.data) return DB_ERROR;
  const list = await db
    .from('pricing_items')
    .select('id, sort_order')
    .eq('category', me.data.category)
    .order('sort_order')
    .order('label');
  if (list.error) return DB_ERROR;

  const ids = list.data.map((r) => r.id);
  const i = ids.indexOf(parsed.data.id);
  const j = parsed.data.direction === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return { ok: true, message: 'O item já está na ponta.' };
  [ids[i], ids[j]] = [ids[j], ids[i]];

  // Reaproveita os mesmos números de ordem da categoria (garantindo que fiquem distintos), para não mexer nas outras.
  const slots = list.data.map((r) => r.sort_order);
  for (let k = 1; k < slots.length; k++) if (slots[k] <= slots[k - 1]) slots[k] = slots[k - 1] + 1;
  const changes = ids
    .map((id, k) => ({ id, sort_order: slots[k] }))
    .filter((c) => list.data.find((r) => r.id === c.id)?.sort_order !== c.sort_order);
  for (const c of changes) {
    const { error } = await db.from('pricing_items').update({ sort_order: c.sort_order }).eq('id', c.id);
    if (error) return DB_ERROR;
  }
  refresh();
  return { ok: true, message: 'Ordem atualizada.' };
}
