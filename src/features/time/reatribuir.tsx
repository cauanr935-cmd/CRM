'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useSessao } from '@/features/shell/sessao';
import { api, mensagemDeErro } from '@/lib/api-client';
import { useConsulta } from '@/lib/use-consulta';

/** Troca o dono de uma oportunidade em aberto. As fechadas ficam com quem as fechou. */
export function Reatribuir({ onReatribuida }: { onReatribuida: () => Promise<void> }) {
  const { usuarios } = useSessao();
  const toast = useToast();
  const consulta = useConsulta(['time-oportunidades'], () => api.oportunidades.listar({ status: 'ABERTA' }));
  const [oportunidadeId, setOportunidadeId] = useState('');
  const [donoId, setDonoId] = useState('');
  const [salvando, setSalvando] = useState(false);

  const itens = consulta.dados?.itens;
  const escolhida = itens?.find((o) => o.id === oportunidadeId);

  async function reatribuir(evento: FormEvent) {
    evento.preventDefault();
    if (!escolhida || !donoId) return;
    setSalvando(true);
    try {
      const nova = await api.oportunidades.editar(escolhida.id, { ownerId: donoId });
      await Promise.all([consulta.recarregar(), onReatribuida()]);
      setOportunidadeId('');
      setDonoId('');
      toast({ titulo: `"${nova.titulo}" agora é de ${nova.ownerNome}`, variante: 'sucesso' });
    } catch (e) {
      toast({ titulo: 'Não foi possível reatribuir', descricao: mensagemDeErro(e), variante: 'erro' });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card className="min-w-0" data-testid="reatribuir">
      <CardHeader>
        <CardTitle>Reatribuir oportunidade</CardTitle>
        <CardDescription>Passe uma oportunidade em aberto para outra pessoa do time.</CardDescription>
      </CardHeader>
      <CardContent>
        {consulta.erro ? (
          <ErrorState erro={consulta.erro} onTentarNovamente={() => void consulta.recarregar()} />
        ) : !itens ? (
          <LoadingState />
        ) : itens.length === 0 ? (
          <EmptyState titulo="Nenhuma oportunidade em aberto" />
        ) : (
          <form onSubmit={reatribuir} className="flex flex-wrap items-end gap-3">
            <div className="flex w-full min-w-0 flex-col gap-1 md:w-auto md:flex-1">
              <Label htmlFor="reatribuir-oportunidade">Oportunidade</Label>
              <Select
                id="reatribuir-oportunidade"
                className="w-full"
                value={escolhida ? oportunidadeId : ''}
                onChange={(e) => {
                  setOportunidadeId(e.target.value);
                  setDonoId('');
                }}
              >
                <option value="">Escolha…</option>
                {itens.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.titulo} · {o.empresaNome} (de {o.ownerNome})
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex w-full flex-col gap-1 md:w-56">
              <Label htmlFor="reatribuir-dono">Novo dono</Label>
              <Select id="reatribuir-dono" className="w-full" value={donoId} onChange={(e) => setDonoId(e.target.value)}>
                <option value="">Escolha…</option>
                {usuarios
                  .filter((u) => u.id !== escolhida?.ownerId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome}
                    </option>
                  ))}
              </Select>
            </div>
            <Button type="submit" carregando={salvando} disabled={!escolhida || !donoId}>
              Reatribuir
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
