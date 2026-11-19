'use client';

import { useMemo, useSyncExternalStore } from 'react';
import type { CartLine } from './types.ts';

// Carrinho só no navegador (localStorage); o servidor recalcula tudo ao gerar o orçamento.
const KEY = 'evys-cart-v1';
const EVENT = 'evys-cart-change';
let fallback = '[]'; // se o localStorage estiver bloqueado, o carrinho vive na memória da aba

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return fallback;
  }
};

const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
};

const parse = (raw: string): CartLine[] => {
  try {
    const a: unknown = JSON.parse(raw);
    return Array.isArray(a) ? (a as CartLine[]) : [];
  } catch {
    return [];
  }
};

function write(lines: CartLine[]) {
  fallback = JSON.stringify(lines);
  try {
    localStorage.setItem(KEY, fallback);
  } catch {
    // sem localStorage: segue só com a memória
  }
  window.dispatchEvent(new Event(EVENT));
}

// `ready` é falso no servidor e na hidratação, para a tela não piscar "carrinho vazio".
export function useCart() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const lines = useMemo(() => parse(raw ?? '[]'), [raw]);
  return { lines, ready: raw !== null };
}

export const readCart = () => parse(read());

// Troca as linhas de um conjunto de itens (ex.: todos os sabores de uma categoria).
// Mantém a posição: as linhas novas entram onde estava a primeira linha trocada, para os itens
// não pularem para o fim da lista ao mudar a quantidade. Item que ainda não estava no carrinho vai para o fim.
export function replaceLines(ids: string[], next: CartLine[]) {
  const incoming = next.filter((l) => l.qty > 0);
  const out: CartLine[] = [];
  let placed = false;
  for (const l of readCart()) {
    if (!ids.includes(l.id)) out.push(l);
    else if (!placed) {
      out.push(...incoming);
      placed = true;
    }
  }
  write(placed ? out : [...out, ...incoming]);
}

export const setLine = (line: CartLine) => replaceLines([line.id], [line]);
export const clearCart = () => write([]);
