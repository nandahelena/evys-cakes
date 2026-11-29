import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { PricingAddForm } from '@/components/dashboard/PricingAddForm';
import { PricingItemActions } from '@/components/dashboard/PricingItemActions';
import { PricingSimulator } from '@/components/dashboard/PricingSimulator';
import { brl } from '@/lib/labels';
import type { PricingItem } from '@/lib/pricing-engine';
import { getAllPricingItems } from '@/lib/pricing-items';
import { PRODUCT_PHOTOS } from '@/lib/pricing-photos';
import './pricing.css';

export const metadata: Metadata = { title: 'Preços · Painel · Evys Cakes' };

const UNIT_LABEL = { un: 'por unidade', kg: 'por kg' } as const;

export default function PricingPage() {
  return (
    <>
      <h1 className="dash-title">Preços</h1>
      <p className="pr-note" role="note">
        Mudanças valem só para novos orçamentos; os já enviados não são alterados.
      </p>
      <Suspense fallback={<p className="small pr-left">Carregando preços…</p>}>
        <PricingContent />
      </Suspense>
    </>
  );
}

async function PricingContent() {
  await connection(); // tela de edição: sempre lê o banco na hora
  let items: PricingItem[];
  try {
    items = await getAllPricingItems();
  } catch {
    return (
      <p className="err" role="alert">
        Não foi possível carregar a tabela de preços agora. Tente atualizar a página em instantes.
      </p>
    );
  }

  const categories = [...new Set(items.map((i) => i.category))];
  const groups = categories.map((c) => ({ category: c, items: items.filter((i) => i.category === c) }));

  return (
    <>
      {items.length === 0 && (
        <p className="dash-empty pr-section" role="status">
          Nenhum item encontrado na tabela de preços. Enquanto isso, os orçamentos usam os preços do cardápio.
        </p>
      )}
      {groups.map((g) => (
        <section key={g.category} className="pr-group" aria-labelledby={`pr-${g.category}`}>
          <h2 id={`pr-${g.category}`} className="pr-h2">
            {g.category}
          </h2>

          {/* Celular: cartões */}
          <ul className="ord-cards">
            {g.items.map((it, i) => (
              <li key={it.key} className={`ord-card pr-card${it.active ? '' : ' pr-off'}`}>
                <div className="ord-card-top">
                  <div>
                    <b className="pr-name">{it.label}</b>
                    {it.description && <p className="ord-meta">{it.description}</p>}
                    {it.options && <p className="ord-meta pr-flav">{flavors(it)}</p>}
                  </div>
                  {!it.active && <span className="st st-lost">Desativado</span>}
                </div>
                <div className="ord-card-bottom">
                  <span>
                    {UNIT_LABEL[it.unit]} · mín. {fmtQty(it)}
                  </span>
                  <b>{brl(it.price)}</b>
                </div>
                <PricingItemActions item={clientItem(it)} categories={categories} photos={PRODUCT_PHOTOS} first={i === 0} last={i === g.items.length - 1} />
              </li>
            ))}
          </ul>

          {/* Desktop: tabela */}
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Cobrança</th>
                  <th scope="col">Mínimo</th>
                  <th scope="col" className="num">
                    Valor
                  </th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((it, i) => (
                  <tr key={it.key} className={it.active ? undefined : 'pr-off'}>
                    <th scope="row">
                      {it.label} {!it.active && <span className="st st-lost">Desativado</span>}
                      {it.description && <small className="pr-desc">{it.description}</small>}
                      {it.options && <small className="pr-desc">{flavors(it)}</small>}
                    </th>
                    <td>{UNIT_LABEL[it.unit]}</td>
                    <td>{fmtQty(it)}</td>
                    <td className="num">
                      <b>{brl(it.price)}</b>
                    </td>
                    <td>
                      <PricingItemActions item={clientItem(it)} categories={categories} photos={PRODUCT_PHOTOS} first={i === 0} last={i === g.items.length - 1} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="card dcard pr-section" aria-labelledby="pr-add">
        <h2 id="pr-add">Adicionar item</h2>
        <p className="pr-help">
          Itens novos já entram no cálculo do orçamento. Eles só aparecem para as clientes quando o cardápio do site passar
          a ler esta tabela (próxima etapa).
        </p>
        <PricingAddForm categories={categories} />
      </section>

      <section className="card dcard pr-section" aria-labelledby="pr-sim">
        <h2 id="pr-sim">Simulador</h2>
        <p className="pr-help">Monte um pedido de teste para conferir o total com os preços atuais. Nada é salvo.</p>
        <PricingSimulator items={items.filter((i) => i.active)} />
      </section>
    </>
  );
}

function fmtQty(it: PricingItem) {
  if (it.minGroup === 'doces') return '50 doces no pedido';
  return `${String(it.minQty).replace('.', ',')} ${it.unit}`;
}

const clientItem = (it: PricingItem) => ({
  id: it.id!,
  label: it.label,
  description: it.description,
  price: it.price,
  unit: it.unit,
  category: it.category,
  photo: it.photo,
  options: it.options,
  essential: it.essential,
  active: it.active,
});

const flavors = (it: PricingItem) => (it.options ?? []).map((o) => `${o.name}: ${o.choices.join(', ')}`).join(' · ');
