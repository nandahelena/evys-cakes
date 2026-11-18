'use client';

import { useState, useTransition } from 'react';
import { movePricingItem, setPricingItemActive, updatePricingItem, type PricingResult } from '@/app/dashboard/pricing/actions';
import { Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';

type Props = {
  item: { id: string; label: string; description: string | null; price: number; unit: 'un' | 'kg'; essential: boolean; active: boolean };
  first: boolean;
  last: boolean;
};

export const moneyInput = (n: number) => n.toFixed(2).replace('.', ',');

/** Botões de cada item da tabela de preços: editar (janela), subir/descer e ativar/desativar. */
export function PricingItemActions({ item, first, last }: Props) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const toast = useToast();

  const run = (fn: () => Promise<PricingResult>, onOk?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        toast(res.message);
        setError('');
        onOk?.();
      } else if (editing) setError(res.error);
      else toast(res.error);
    });

  const save = (form: FormData) =>
    run(
      () =>
        updatePricingItem({
          id: item.id,
          label: String(form.get('label') ?? ''),
          description: String(form.get('description') ?? ''),
          price: String(form.get('price') ?? ''),
        }),
      () => setEditing(false),
    );

  return (
    <>
      <div className="act pr-act">
        <button type="button" className="btn btn-s btn-sm" onClick={() => setEditing(true)} disabled={pending}>
          Editar
        </button>
        <button
          type="button"
          className="btn btn-s btn-sm pr-move"
          aria-label={`Subir ${item.label}`}
          disabled={pending || first}
          onClick={() => run(() => movePricingItem({ id: item.id, direction: 'up' }))}
        >
          ↑
        </button>
        <button
          type="button"
          className="btn btn-s btn-sm pr-move"
          aria-label={`Descer ${item.label}`}
          disabled={pending || last}
          onClick={() => run(() => movePricingItem({ id: item.id, direction: 'down' }))}
        >
          ↓
        </button>
        {!item.essential && (
          <button
            type="button"
            className="btn btn-s btn-sm"
            disabled={pending}
            onClick={() => run(() => setPricingItemActive({ id: item.id, active: !item.active }))}
          >
            {item.active ? 'Desativar' : 'Ativar'}
          </button>
        )}
      </div>

      {editing && (
        <Dialog title={`Editar ${item.label}`} onClose={() => !pending && (setEditing(false), setError(''))}>
          <p>Mudanças valem só para novos orçamentos; os já enviados não são alterados.</p>
          <form action={save}>
            <label className="field">
              Nome
              <input name="label" defaultValue={item.label} required minLength={2} maxLength={60} />
            </label>
            <label className="field">
              Descrição <small>(opcional)</small>
              <textarea name="description" defaultValue={item.description ?? ''} maxLength={200} />
            </label>
            <label className="field">
              Valor {item.unit === 'kg' ? 'por kg' : 'por unidade'} (R$)
              <input name="price" inputMode="decimal" defaultValue={moneyInput(item.price)} required pattern="\s*(R\$)?\s*\d+([.,]\d{1,2})?\s*" title="Valor em reais, por exemplo 4,50" />
            </label>
            {item.essential && <p className="small pr-left">Item do cardápio do site: pode mudar o valor, mas não pode ser desativado.</p>}
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <div className="dlg-actions">
              <button type="button" className="btn btn-s btn-sm" onClick={() => (setEditing(false), setError(''))} disabled={pending}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-p btn-sm" disabled={pending}>
                {pending ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
