'use client';

import { useMemo, useState } from 'react';
import { brl } from '@/lib/labels';
import { calculateQuoteFromItems, type PricingItem } from '@/lib/pricing-engine';

type Row = { key: string; qty: string };

/** Simula um orçamento com os preços atuais da tabela. Só leitura: não grava pedido. */
export function PricingSimulator({ items }: { items: PricingItem[] }) {
  const [rows, setRows] = useState<Row[]>([{ key: items[0]?.key ?? '', qty: String(items[0]?.minQty ?? 1) }]);
  const byKey = useMemo(() => new Map(items.map((i) => [i.key, i])), [items]);
  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);

  const quote = useMemo(() => {
    // Massa e recheio não mudam o preço: o simulador escolhe a primeira opção de cada um.
    const cart = rows
      .filter((r) => byKey.has(r.key))
      .map((r) => {
        const it = byKey.get(r.key)!;
        return {
          id: r.key,
          qty: Number(r.qty.replace(',', '.')),
          choice: it.options ? Object.fromEntries(it.options.map((o) => [o.name, o.choices[0]])) : undefined,
        };
      });
    try {
      return calculateQuoteFromItems(cart, items);
    } catch {
      return null;
    }
  }, [rows, items, byKey]);

  const update = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  if (!items.length) return <p className="dash-empty">Nenhum item ativo para simular.</p>;

  return (
    <div className="pr-sim">
      <ul className="pr-sim-rows">
        {rows.map((r, i) => {
          const it = byKey.get(r.key);
          return (
            <li key={i}>
              <label className="field">
                Item
                <select
                  value={r.key}
                  onChange={(e) => update(i, { key: e.target.value, qty: String(byKey.get(e.target.value)?.minQty ?? 1).replace('.', ',') })}
                >
                  {categories.map((c) => (
                    <optgroup key={c} label={c}>
                      {items
                        .filter((x) => x.category === c)
                        .map((x) => (
                          <option key={x.key} value={x.key}>
                            {x.label}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="field pr-qty">
                Quantidade ({it?.unit ?? 'un'})
                <input inputMode="decimal" value={r.qty} onChange={(e) => update(i, { qty: e.target.value })} />
              </label>
              {rows.length > 1 && (
                <button type="button" className="btn btn-s btn-sm" aria-label="Remover item da simulação" onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))}>
                  Remover
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-s btn-sm" onClick={() => setRows((rs) => [...rs, { key: items[0].key, qty: String(items[0].minQty).replace('.', ',') }])}>
        Adicionar item à simulação
      </button>

      {quote && (
        <dl className="qsum pr-sum" aria-live="polite">
          <div>
            <dt>Total</dt>
            <dd>{brl(quote.total)}</dd>
          </div>
          <div>
            <dt>Entrada ({Math.round(quote.breakdown.entradaPct * 100)}%)</dt>
            <dd>{brl(quote.entrada)}</dd>
          </div>
          <div>
            <dt>Restante na retirada</dt>
            <dd>{brl(quote.restante)}</dd>
          </div>
        </dl>
      )}
      {quote && !quote.ok && (
        <p className="err" role="status">
          {quote.errors[0]}
        </p>
      )}
    </div>
  );
}
