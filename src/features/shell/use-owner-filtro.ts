'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { useSessao } from './sessao';

export const PARAM_OWNER = 'ownerId';

/** Acrescenta `?ownerId=` a um caminho (que pode já ter query ou âncora). */
export function comOwner(href: string, ownerId: string | undefined): string {
  if (!ownerId) return href;
  const url = new URL(href, 'http://local');
  url.searchParams.set(PARAM_OWNER, ownerId);
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Vendedor escolhido pelo gestor, guardado em `?ownerId=`.
 * `ownerId === undefined` significa "time inteiro" para o gestor; para o vendedor é sempre
 * `undefined` (a API já restringe ao próprio). Pode ir direto para a API: `{ ownerId }`.
 */
export function useOwnerFiltro() {
  const { isGestor, usuarios } = useSessao();
  const parametros = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const pedido = parametros.get(PARAM_OWNER);
  // Id desconhecido na URL vale como "time", para a tela não cair num 404.
  const ownerId = isGestor && usuarios.some((u) => u.id === pedido) ? pedido! : undefined;

  const setOwnerId = useCallback(
    (id: string | undefined) => {
      const novos = new URLSearchParams(parametros);
      if (id) novos.set(PARAM_OWNER, id);
      else novos.delete(PARAM_OWNER);
      const query = novos.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [parametros, pathname, router],
  );

  /** Use nos links entre telas para não perder a seleção. */
  const href = useCallback((caminho: string) => comOwner(caminho, ownerId), [ownerId]);

  return { ownerId, setOwnerId, href, usuarios, isGestor };
}
