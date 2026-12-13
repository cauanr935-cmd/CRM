'use client';

import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputMoeda } from '@/components/ui/input-moeda';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import type { MetaReversaResposta } from '@/contracts/api';
import { useOwnerFiltro } from '@/features/shell/use-owner-filtro';
import { api, ApiError, mensagemDeErro } from '@/lib/api-client';
import { useConsulta } from '@/lib/use-consulta';
import { Funil } from './funil';

const TAXAS = [
  { campo: 'taxaPropostaVenda', rotulo: 'Proposta → venda (%)' },
  { campo: 'taxaReuniaoProposta', rotulo: 'Reunião → proposta (%)' },
  { campo: 'taxaProspectReuniao', rotulo: 'Prospect → reunião (%)' },
] as const;

type CampoTaxa = (typeof TAXAS)[number]['campo'];
type Erros = Partial<Record<CampoTaxa | 'metaCentavos' | 'ticketMedioCentavos', string>>;

const FONTE = { historico: 'Sugestão: histórico', padrao_livro: 'Sugestão: padrão do livro' } as const;

/**
 * Com meta zero a API só devolve o que interessa aqui, `taxasSugeridas`; ticket e taxas
 * são apenas valores que passam na validação.
 */
const SO_TAXAS = {
  metaCentavos: 0,
  ticketMedioCentavos: 1,
  taxaPropostaVenda: 100,
  taxaReuniaoProposta: 100,
  taxaProspectReuniao: 100,
};

/** Inteiro de 1 a 100 (RN-15), ou `null`. */
function lerTaxa(texto: string): number | null {
  const n = /^\d+$/.test(texto.trim()) ? Number(texto) : 0;
  return n >= 1 && n <= 100 ? n : null;
}

export function CalculadoraMetaReversa() {
  const { ownerId } = useOwnerFiltro();
  const sugestao = useConsulta(['meta-reversa-taxas', ownerId], () => api.metaReversa(SO_TAXAS, { ownerId }));
  const taxas = sugestao.dados?.taxasSugeridas;

  const [meta, setMeta] = useState<number | null>(null);
  const [ticket, setTicket] = useState<number | null>(null);
  /** Só as taxas que a pessoa mexeu; as demais seguem a sugestão do vendedor escolhido. */
  const [editadas, setEditadas] = useState<Partial<Record<CampoTaxa, string>>>({});
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [calculo, setCalculo] = useState<{ ownerId?: string; dados: MetaReversaResposta }>();
  // Um resultado de outro vendedor não fica na tela.
  const resultado = calculo && calculo.ownerId === ownerId ? calculo.dados : undefined;

  function mudou() {
    setCalculo(undefined);
    setFalha(undefined);
  }

  async function calcular(evento: FormEvent) {
    evento.preventDefault();
    if (!taxas) return;
    mudou();

    const novos: Erros = {};
    if (meta === null || meta < 0) novos.metaCentavos = 'Informe a meta em reais.';
    if (ticket === null || ticket <= 0) novos.ticketMedioCentavos = 'Informe um ticket médio maior que zero.';
    const valores = {} as Record<CampoTaxa, number>;
    for (const { campo } of TAXAS) {
      const n = lerTaxa(editadas[campo] ?? String(taxas[campo]));
      if (n === null) novos[campo] = 'Use um número inteiro de 1 a 100.';
      else valores[campo] = n;
    }
    setErros(novos);
    if (Object.keys(novos).length > 0) return;

    setEnviando(true);
    try {
      const dados = await api.metaReversa(
        { metaCentavos: meta!, ticketMedioCentavos: ticket!, ...valores },
        { ownerId },
      );
      setCalculo({ ownerId, dados });
    } catch (erro) {
      const campos = erro instanceof ApiError ? erro.campos : [];
      if (campos.length > 0) setErros(Object.fromEntries(campos.map((c) => [c.campo, c.mensagem])));
      setFalha(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo="Meta Reversa"
        descricao="Parta da meta do mês e descubra quantos prospects, reuniões, propostas e vendas ela exige."
      />

      {sugestao.carregando ? (
        <LoadingState />
      ) : !taxas ? (
        <ErrorState erro={sugestao.erro} onTentarNovamente={() => void sugestao.recarregar()} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
          <Card>
            <CardContent className="pt-4">
              <form noValidate onSubmit={calcular} className="flex flex-col gap-3">
                <Field id="meta" label="Meta do mês" erro={erros.metaCentavos}>
                  <InputMoeda
                    value={meta}
                    onValueChange={(v) => {
                      setMeta(v);
                      mudou();
                    }}
                  />
                </Field>
                <Field id="ticket" label="Ticket médio" erro={erros.ticketMedioCentavos}>
                  <InputMoeda
                    value={ticket}
                    onValueChange={(v) => {
                      setTicket(v);
                      mudou();
                    }}
                  />
                </Field>
                {TAXAS.map(({ campo, rotulo }) => (
                  <Field
                    key={campo}
                    id={campo}
                    label={rotulo}
                    erro={erros[campo]}
                    dica={editadas[campo] === undefined ? FONTE[taxas.fonte] : 'Valor ajustado por você'}
                  >
                    <Input
                      inputMode="numeric"
                      value={editadas[campo] ?? String(taxas[campo])}
                      onChange={(e) => {
                        setEditadas({ ...editadas, [campo]: e.target.value });
                        mudou();
                      }}
                    />
                  </Field>
                ))}
                {falha && <Alert variant="erro">{falha}</Alert>}
                <Button type="submit" carregando={enviando}>
                  Calcular
                </Button>
              </form>
            </CardContent>
          </Card>

          {resultado ? (
            <Funil resultado={resultado} />
          ) : (
            <EmptyState
              titulo="Nenhum cálculo ainda"
              descricao="Informe a meta e o ticket médio e clique em Calcular."
            />
          )}
        </div>
      )}
    </div>
  );
}
