'use client';

import Image from 'next/image';
import { useState, useTransition } from 'react';
import { movePricingItem, setPricingItemActive, updatePricingItem, type PricingResult } from '@/app/dashboard/pricing/actions';
import { Dialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import type { PricingOption } from '@/lib/pricing-engine';

type Props = {
  item: {
    id: string;
    label: string;
    description: string | null;
    price: number;
    unit: 'un' | 'kg';
    category: string;
    photo: string | null;
    options: PricingOption[] | null;
    essential: boolean;
    active: boolean;
  };
  categories: string[];
  photos: readonly { src: string; label: string }[];
  first: boolean;
  last: boolean;
};

type Group = { name: string; choices: string };

export const moneyInput = (n: number) => n.toFixed(2).replace('.', ',');
const toGroups = (opts: PricingOption[] | null): Group[] => (opts ?? []).map((o) => ({ name: o.name, choices: o.choices.join(', ') }));

/** Botões de cada item da tabela de preços: editar (janela), subir/descer e ativar/desativar. */
export function PricingItemActions({ item, categories, photos, first, last }: Props) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(item.photo ?? '');
  const [groups, setGroups] = useState<Group[]>(() => toGroups(item.options));
  const [pending, start] = useTransition();
  const toast = useToast();

  const open = () => {
    setPhoto(item.photo ?? '');
    setGroups(toGroups(item.options));
    setError('');
    setEditing(true);
  };
  const close = () => {
    setEditing(false);
    setError('');
  };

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
          category: String(form.get('category') ?? ''),
          photo,
          options: groups
            .filter((g) => g.name.trim() || g.choices.trim())
            .map((g) => ({ name: g.name, choices: g.choices.split(',').map((c) => c.trim()).filter(Boolean) })),
        }),
      () => setEditing(false),
    );

  const setGroup = (i: number, patch: Partial<Group>) => setGroups((gs) => gs.map((g, k) => (k === i ? { ...g, ...patch } : g)));
  const listId = `pr-cat-${item.id}`;

  return (
    <>
      <div className="act pr-act">
        <button type="button" className="btn btn-s btn-sm" onClick={open} disabled={pending}>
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
        <Dialog title={`Editar ${item.label}`} onClose={() => !pending && close()}>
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
            <label className="field">
              Categoria
              <input name="category" defaultValue={item.category} required minLength={2} maxLength={40} list={listId} />
              <datalist id={listId}>
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>

            <div className="field">
              <label htmlFor={`pr-photo-${item.id}`}>Foto</label>
              <div className="pr-photo">
                <span className="pr-thumb">
                  {photo ? <Image src={photo} alt="" fill sizes="56px" style={{ objectFit: 'cover' }} /> : <small>Sem foto</small>}
                </span>
                <select id={`pr-photo-${item.id}`} value={photo} onChange={(e) => setPhoto(e.target.value)}>
                  <option value="">Sem foto</option>
                  {photos.map((p) => (
                    <option key={p.src} value={p.src}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset className="pr-flavors">
              <legend>Sabores</legend>
              <small>Opções que a cliente escolhe, sem mudar o preço. Separe os sabores por vírgula.</small>
              {groups.map((g, i) => (
                <div key={i} className="pr-flavor">
                  <label className="field">
                    Grupo
                    <input value={g.name} onChange={(e) => setGroup(i, { name: e.target.value })} maxLength={30} placeholder="Ex.: Recheio" />
                  </label>
                  <label className="field">
                    Sabores
                    <textarea value={g.choices} onChange={(e) => setGroup(i, { choices: e.target.value })} placeholder="Ex.: Ninho, Brigadeiro, Coco" />
                  </label>
                  <button type="button" className="btn btn-s btn-sm" onClick={() => setGroups((gs) => gs.filter((_, k) => k !== i))}>
                    Remover grupo
                  </button>
                </div>
              ))}
              {groups.length < 4 && (
                <button type="button" className="btn btn-s btn-sm" onClick={() => setGroups((gs) => [...gs, { name: '', choices: '' }])}>
                  Adicionar grupo de sabores
                </button>
              )}
            </fieldset>

            {item.essential && <p className="small pr-left">Item do cardápio do site: pode ser editado, mas não pode ser desativado.</p>}
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <div className="dlg-actions">
              <button type="button" className="btn btn-s btn-sm" onClick={close} disabled={pending}>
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
