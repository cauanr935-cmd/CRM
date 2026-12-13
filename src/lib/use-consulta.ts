'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface Consulta<T> {
  /** `undefined` enquanto a primeira resposta desta chave não chega. */
  dados: T | undefined;
  erro: unknown;
  /** Primeira carga (ou a chave mudou) ainda sem resposta. */
  carregando: boolean;
  /** Busca de novo mantendo os dados na tela. */
  recarregar: () => Promise<void>;
  /** Troca os dados localmente (atualização otimista). */
  mutar: (dados: T) => void;
}

interface Estado<T> {
  chave: string;
  dados?: T;
  erro?: unknown;
}

/**
 * Busca de dados no cliente. `chave` identifica a consulta: mudou algum item, busca de novo.
 *
 *   const q = useConsulta(['oportunidades', ownerId], () => api.oportunidades.listar({ ownerId }));
 */
export function useConsulta<T>(chave: readonly unknown[], buscar: () => Promise<T>): Consulta<T> {
  const texto = JSON.stringify(chave);
  const [estado, setEstado] = useState<Estado<T>>({ chave: '' });
  const buscarRef = useRef(buscar);
  const sequencia = useRef(0);

  useEffect(() => {
    buscarRef.current = buscar;
  });

  const executar = useCallback(async () => {
    const minha = ++sequencia.current;
    try {
      const dados = await buscarRef.current();
      // Resposta atrasada de uma consulta já substituída é descartada.
      if (minha === sequencia.current) setEstado({ chave: texto, dados });
    } catch (erro) {
      if (minha === sequencia.current) setEstado({ chave: texto, erro });
    }
  }, [texto]);

  useEffect(() => {
    void executar();
  }, [executar]);

  const atual = estado.chave === texto;
  return {
    dados: atual ? estado.dados : undefined,
    erro: atual ? estado.erro : undefined,
    carregando: !atual,
    recarregar: executar,
    mutar: (dados) => setEstado({ chave: texto, dados }),
  };
}
