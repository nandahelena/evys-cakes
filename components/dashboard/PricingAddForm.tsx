'use client';

import { useRef, useState, useTransition } from 'react';
import { createPricingItem } from '@/app/dashboard/pricing/actions';
import { useToast } from '@/components/ui/Toast';

/** Formulário para cadastrar um item novo na tabela de preços. A key é gerada no servidor a partir do nome. */
export function PricingAddForm({ categories }: { categories: string[] }) {
  const [error, setError] = useState('');
  const [unit, setUnit] = useState<'un' | 'kg'>('un');
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  const submit = (form: FormData) =>
    start(async () => {
      const get = (k: string) => String(form.get(k) ?? '');
      const res = await createPricingItem({
        label: get('label'),
        description: get('description'),
        category: get('category'),
        unit: get('unit'),
        price: get('price'),
        minQty: get('minQty'),
        step: get('step'),
      });
      if (res.ok) {
        toast(res.message);
        setError('');
        formRef.current?.reset();
        setUnit('un');
      } else setError(res.error);
    });

  return (
    <form ref={formRef} action={submit} className="pr-form">
      <div className="pr-grid">
        <label className="field">
          Nome
          <input name="label" required minLength={2} maxLength={60} placeholder="Ex.: Brownie" />
        </label>
        <label className="field">
          Categoria
          <input name="category" required minLength={2} maxLength={40} list="pr-categories" placeholder="Escolha ou digite uma nova" />
          <datalist id="pr-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          Tipo de cobrança
          <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value as 'un' | 'kg')}>
            <option value="un">Por unidade</option>
            <option value="kg">Por kg</option>
          </select>
        </label>
        <label className="field">
          Valor {unit === 'kg' ? 'por kg' : 'por unidade'} (R$)
          <input name="price" inputMode="decimal" required placeholder="0,00" pattern="\s*(R\$)?\s*\d+([.,]\d{1,2})?\s*" title="Valor em reais, por exemplo 4,50" />
        </label>
        <label className="field">
          Pedido mínimo ({unit})
          <input name="minQty" inputMode="decimal" required defaultValue="1" key={`min-${unit}`} />
        </label>
        <label className="field">
          Sobe de quanto em quanto ({unit})
          <input name="step" inputMode="decimal" required defaultValue={unit === 'kg' ? '0,5' : '1'} key={`step-${unit}`} />
        </label>
      </div>
      <label className="field">
        Descrição <small>(opcional)</small>
        <textarea name="description" maxLength={200} />
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-p btn-sm pr-submit" disabled={pending}>
        {pending ? 'Adicionando…' : 'Adicionar item'}
      </button>
    </form>
  );
}
