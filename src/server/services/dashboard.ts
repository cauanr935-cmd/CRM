/** Indicadores do funil (RN-09 a RN-14, RN-20 a RN-26). Aqui só se busca e recorta; o cálculo é do domínio. */
import 'server-only';
import type {
  DashboardQuery,
  DashboardResposta,
  ForecastDTO,
  LinhaVendedorDTO,
} from '../../contracts/api';
import { forecastDoMes, porFase, porMes, resumoPipeline } from '../../domain/calculos';
import { mesAtual, mesDe } from '../../domain/datas';
import type { OportunidadeCalc } from '../../domain/tipos';
import { listarMetas } from '../repositories/metas';
import * as repo from '../repositories/oportunidades';
import { listarUsuarios } from '../repositories/usuarios';
import { alertasDTO } from './dto';
import { ctxDe, donoDoEscopo, type Ator } from './escopo';
import { agoraDoSistema } from './relogio';

function forecast(os: OportunidadeCalc[], mes: string, metaCentavos: number | null): ForecastDTO {
  return { ...forecastDoMes(os, mes, metaCentavos), metaCentavos };
}

/** Vendedores ativos e qualquer usuário com aberta, ganha no mês ou meta no mês. */
async function linhasPorVendedor(
  ator: Ator,
  registros: repo.OportunidadeRegistro[],
  metas: Map<string, number>,
  mes: string,
  agora: Date,
): Promise<LinhaVendedorDTO[]> {
  const porDono = Map.groupBy(registros, (o) => o.ownerId);
  const temMovimento = (id: string) =>
    metas.has(id) ||
    (porDono.get(id) ?? []).some(
      (o) => o.status === 'ABERTA' || (o.fechadaEm !== null && mesDe(o.fechadaEm) === mes),
    );
  const usuarios = await listarUsuarios(ator);
  return usuarios
    .filter((u) => (u.role === 'VENDEDOR' && u.ativo) || temMovimento(u.id))
    .map((u) => {
      const dele = porDono.get(u.id) ?? [];
      const calc = dele.map(repo.paraCalc);
      const previsao = forecast(calc, mes, metas.get(u.id) ?? null);
      return {
        userId: u.id,
        nome: u.nome,
        resumo: resumoPipeline(calc),
        forecast: previsao,
        qtdAlertasCriticos: alertasDTO(dele, agora, previsao.coberturaPct).filter(
          (a) => a.severidade === 'critico',
        ).length,
      };
    });
}

export async function obterDashboard(
  ator: Ator,
  query: DashboardQuery = {},
  agora: Date = agoraDoSistema(),
): Promise<DashboardResposta> {
  const dono = await donoDoEscopo(ator, query.ownerId);
  const mes = query.mes ?? mesAtual(agora);
  const [registros, metas] = await Promise.all([
    repo.listarParaDashboard(ctxDe(ator), { ownerId: dono }),
    listarMetas(ator, mes, dono),
  ]);
  const calc = registros.map(repo.paraCalc);
  const previsao = forecast(calc, mes, metas.totalCentavos);
  const porVendedor =
    ator.role === 'GESTOR' && dono === undefined
      ? await linhasPorVendedor(
          ator,
          registros,
          new Map(metas.itens.map((m) => [m.userId, m.valorCentavos])),
          mes,
          agora,
        )
      : null;
  return {
    mes,
    resumo: resumoPipeline(calc),
    porFase: porFase(calc),
    porMes: porMes(calc, agora),
    forecast: previsao,
    alertas: alertasDTO(registros, agora, previsao.coberturaPct),
    porVendedor,
  };
}
