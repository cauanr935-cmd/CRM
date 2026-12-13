'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import type { LinhaVendedorDTO } from '@/contracts/api';
import { api } from '@/lib/api-client';
import { formatMes, mesCorrente } from '@/lib/formatos';
import { useConsulta } from '@/lib/use-consulta';
import { MetaDialogo } from './meta-dialogo';
import { Reatribuir } from './reatribuir';
import { TabelaTime } from './tabela';

export function Time() {
  const [campoMes, setCampoMes] = useState(mesCorrente);
  // Campo apagado ou incompleto vale como o mês atual.
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(campoMes) ? campoMes : mesCorrente();
  // Sem `ownerId`, o gestor recebe o time inteiro e `porVendedor`.
  const consulta = useConsulta(['time', mes], () => api.dashboard({ mes }));
  const [editando, setEditando] = useState<LinhaVendedorDTO | null>(null);
  const { dados } = consulta;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader titulo="Time" descricao={`Funil em aberto por vendedor e resultado de ${formatMes(mes)}.`} />
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="mes-time">Mês</Label>
        <Input
          id="mes-time"
          data-testid="mes-time"
          type="month"
          className="w-48"
          value={campoMes}
          onChange={(e) => setCampoMes(e.target.value)}
        />
      </div>

      {consulta.erro ? (
        <ErrorState erro={consulta.erro} onTentarNovamente={() => void consulta.recarregar()} />
      ) : !dados ? (
        <LoadingState />
      ) : !dados.porVendedor?.length ? (
        <EmptyState titulo="Nenhum vendedor no time" descricao="Os vendedores ativos aparecem aqui." />
      ) : (
        <TabelaTime
          linhas={dados.porVendedor}
          resumo={dados.resumo}
          forecast={dados.forecast}
          onEditarMeta={setEditando}
        />
      )}

      <Reatribuir onReatribuida={consulta.recarregar} />

      <MetaDialogo mes={mes} vendedor={editando} onFechar={() => setEditando(null)} onSalva={consulta.recarregar} />
    </div>
  );
}
