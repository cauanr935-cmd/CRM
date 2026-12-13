import type { OportunidadeCalc } from './tipos';

export type Alerta = {
  codigo:
    | 'CONCENTRADO'
    | 'TOPO_VAZIO'
    | 'NADA_MADURO'
    | 'PARADA'
    | 'SEM_PROXIMO_PASSO'
    | 'ATRASADA'
    | 'META_DESCOBERTA';
  severidade: 'aviso' | 'critico';
  oportunidadeId?: string;
  mensagem: string;
};
export function alertas(_os: OportunidadeCalc[], _hoje: Date, _cobertura: number | null): Alerta[] {
  throw new Error('NOT_IMPLEMENTED');
}
