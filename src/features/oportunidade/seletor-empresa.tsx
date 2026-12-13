'use client';

import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { api, mensagemDeErro } from '@/lib/api-client';
import { cn } from '@/lib/cn';

export interface EmpresaEscolhida {
  id: string;
  nome: string;
}

interface Props {
  value: EmpresaEscolhida | null;
  onValueChange: (empresa: EmpresaEscolhida | null) => void;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'data-testid'?: string;
}

const normalizar = (t: string) => t.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Autocomplete de empresas (combobox), com a opção de criar a que não existe. */
export function SeletorEmpresa({ value, onValueChange, ...props }: Props) {
  const toast = useToast();
  const idLista = useId();
  const [texto, setTexto] = useState(value?.nome ?? '');
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const [criando, setCriando] = useState(false);
  const [busca, setBusca] = useState<{ termo: string; itens: EmpresaEscolhida[]; erro?: string } | null>(null);
  const termo = texto.trim();

  useEffect(() => {
    if (!aberto) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      try {
        const { itens } = await api.empresas.listar({ q: termo, pageSize: 8 });
        if (vigente) setBusca({ termo, itens });
      } catch (erro) {
        if (vigente) setBusca({ termo, itens: [], erro: mensagemDeErro(erro) });
      }
    }, 200);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [termo, aberto]);

  const atual = busca?.termo === termo ? busca : null;
  const itens = atual?.itens ?? [];
  const podeCriar = !!atual && !atual.erro && termo !== '' && !itens.some((e) => normalizar(e.nome) === normalizar(termo));
  const total = itens.length + (podeCriar ? 1 : 0);
  const idOpcao = (i: number) => `${idLista}-${i}`;

  function escolher(empresa: EmpresaEscolhida) {
    setTexto(empresa.nome);
    setAberto(false);
    onValueChange({ id: empresa.id, nome: empresa.nome });
  }

  async function criar() {
    setCriando(true);
    try {
      escolher(await api.empresas.criar({ nome: termo }));
    } catch (erro) {
      toast({ titulo: 'Não foi possível criar a empresa', descricao: mensagemDeErro(erro), variante: 'erro' });
    } finally {
      setCriando(false);
    }
  }

  const acionar = (i: number) => (i < itens.length ? escolher(itens[i]) : void criar());

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberto) setAberto(true);
      else if (total) setAtivo((i) => (i + (e.key === 'ArrowDown' ? 1 : total - 1)) % total);
    } else if (e.key === 'Enter' && aberto) {
      e.preventDefault();
      if (ativo < total && !criando) acionar(ativo);
    } else if (e.key === 'Escape' && aberto) {
      e.preventDefault();
      setAberto(false);
    }
  }

  const opcao = 'block w-full cursor-pointer px-3 py-2 text-left text-sm';

  return (
    <div className="relative">
      <Input
        {...props}
        role="combobox"
        aria-expanded={aberto}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={aberto && ativo < total ? idOpcao(ativo) : undefined}
        autoComplete="off"
        placeholder="Digite para buscar"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setAberto(true);
          setAtivo(0);
          if (value) onValueChange(null);
        }}
        onFocus={() => {
          if (!value) setAberto(true);
        }}
        onClick={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        onKeyDown={aoTeclar}
      />
      <ul
        id={idLista}
        role="listbox"
        aria-label="Empresas"
        hidden={!aberto}
        className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-slate-300 bg-white py-1 shadow-lg"
        // Sem isto, o campo perde o foco antes do clique chegar à opção.
        onMouseDown={(e) => e.preventDefault()}
      >
        {itens.map((empresa, i) => (
          <li
            key={empresa.id}
            id={idOpcao(i)}
            role="option"
            aria-selected={i === ativo}
            className={cn(opcao, i === ativo && 'bg-indigo-100')}
            onClick={() => escolher(empresa)}
          >
            {empresa.nome}
          </li>
        ))}
        {podeCriar && (
          <li
            id={idOpcao(itens.length)}
            role="option"
            aria-selected={ativo === itens.length}
            aria-disabled={criando || undefined}
            className={cn(opcao, 'font-medium text-indigo-800', ativo === itens.length && 'bg-indigo-100')}
            onClick={() => {
              if (!criando) void criar();
            }}
          >
            {criando ? 'Criando…' : `Criar empresa “${termo}”`}
          </li>
        )}
        {total === 0 && (
          <li role="presentation" className="px-3 py-2 text-sm text-slate-600">
            {atual ? (atual.erro ?? 'Digite o nome para criar a primeira empresa.') : 'Buscando…'}
          </li>
        )}
      </ul>
    </div>
  );
}
