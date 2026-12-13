'use client';

/** Barras horizontais (cabem em telas estreitas). Os valores chegam prontos da API; aqui só se desenha. */
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { DashboardResposta } from '@/contracts/api';
import { formatBRL, formatMes, formatPercentual, rotuloFase } from '@/lib/formatos';

const AZUL = '#2a78d6';
const LARANJA = '#eb6834';
const VERMELHO = '#d03b3b';

interface Barra {
  id: string;
  nome: string;
  valor: number;
  rotulo: string;
  cor: string;
  detalhes: string[];
  atrasado?: boolean;
}

interface FormaProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: Barra;
}

/** Uma barra por item, mesmo zerado: o zero vira um traço na linha de base. */
function forma(prefixo: string) {
  return function Forma({ x = 0, y = 0, width = 0, height = 0, payload }: FormaProps) {
    if (!payload) return <g />;
    const l = Math.max(width, 2);
    const r = Math.min(4, l / 2, height / 2);
    return (
      <g>
        <path
          data-testid={`${prefixo}-${payload.id}`}
          data-barra={prefixo}
          data-atrasado={payload.atrasado}
          fill={payload.cor}
          d={`M${x},${y}h${l - r}a${r},${r} 0 0 1 ${r},${r}v${height - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${r - l}z`}
        />
        {/* Texto próprio: o rótulo do recharts quebra linha conforme o tamanho da barra. */}
        <text x={x + l + 6} y={y + height / 2} dominantBaseline="central" fill="#0f172a">
          {payload.rotulo}
        </text>
      </g>
    );
  };
}

function Dica({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Barra }> }) {
  const barra = payload?.[0]?.payload;
  if (!active || !barra) return null;
  return (
    <div className="rounded-md border border-slate-200 bg-white p-2 text-xs text-slate-900 shadow-sm">
      <p className="font-semibold">{barra.nome}</p>
      {barra.detalhes.map((d) => (
        <p key={d}>{d}</p>
      ))}
    </div>
  );
}

function Barras({ barras, prefixo, descricao }: { barras: Barra[]; prefixo: string; descricao: string }) {
  return (
    <div role="img" aria-label={descricao} data-testid={`grafico-${prefixo}`} className="min-w-0 text-xs">
      <ResponsiveContainer width="100%" height={barras.length * 36 + 8} initialDimension={{ width: 300, height: 100 }}>
        <BarChart
          data={barras}
          layout="vertical"
          margin={{ top: 4, right: 128, bottom: 4, left: 0 }}
          accessibilityLayer={false}
        >
          <XAxis type="number" hide domain={[0, (max: number) => Math.max(max, 1)]} />
          <YAxis
            type="category"
            dataKey="nome"
            // Espaço não separável: cada nome fica numa linha só.
            tickFormatter={(nome: string) => nome.replaceAll(' ', '\u00a0')}
            width={112}
            tick={{ fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <Tooltip content={<Dica />} cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey="valor" barSize={18} shape={forma(prefixo)} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function VerTabela({ rotulo, colunas, linhas }: { rotulo: string; colunas: string[]; linhas: string[][] }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-medium text-indigo-800">Ver em tabela</summary>
      <div className="mt-2">
        <Table label={rotulo}>
          <TableHeader>
            <TableRow>
              {colunas.map((c) => (
                <TableHead key={c}>{c}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((linha) => (
              <TableRow key={linha[0]}>
                {linha.map((celula, i) => (
                  <TableCell key={colunas[i]} className="whitespace-nowrap">
                    {celula}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </details>
  );
}

const negocios = (qtd: number) => `${qtd} ${qtd === 1 ? 'oportunidade' : 'oportunidades'}`;

export function GraficoTotais({ resumo }: { resumo: DashboardResposta['resumo'] }) {
  const barras: Barra[] = [
    { id: 'bruto', nome: 'Bruto', valor: resumo.brutoCentavos, cor: AZUL },
    { id: 'balanceado', nome: 'Balanceado', valor: resumo.ponderadoCentavos, cor: LARANJA },
  ].map((b) => ({ ...b, rotulo: formatBRL(b.valor), detalhes: [formatBRL(b.valor)] }));
  return (
    <>
      <Barras
        barras={barras}
        prefixo="total"
        descricao={barras.map((b) => `${b.nome}: ${b.rotulo}`).join('; ')}
      />
      <VerTabela
        rotulo="Tabela Bruto x Balanceado"
        colunas={['Indicador', 'Valor']}
        linhas={barras.map((b) => [b.nome, b.rotulo])}
      />
    </>
  );
}

export function GraficoFases({ porFase }: { porFase: DashboardResposta['porFase'] }) {
  const barras: Barra[] = porFase.map((f) => ({
    id: f.fase,
    nome: rotuloFase(f.fase),
    valor: f.brutoCentavos,
    rotulo: `${f.qtd} · ${formatBRL(f.brutoCentavos)}`,
    cor: AZUL,
    detalhes: [
      negocios(f.qtd),
      `Bruto: ${formatBRL(f.brutoCentavos)}`,
      `Balanceado: ${formatBRL(f.ponderadoCentavos)}`,
    ],
  }));
  return (
    <>
      <Barras
        barras={barras}
        prefixo="fase"
        descricao={`Valor bruto por fase. ${porFase
          .map((f) => `${rotuloFase(f.fase)}: ${negocios(f.qtd)}, ${formatBRL(f.brutoCentavos)}`)
          .join('; ')}`}
      />
      <VerTabela
        rotulo="Tabela por fase"
        colunas={['Fase', 'Quantidade', 'Bruto', 'Balanceado', '% do Bruto']}
        linhas={porFase.map((f) => [
          rotuloFase(f.fase),
          String(f.qtd),
          formatBRL(f.brutoCentavos),
          formatBRL(f.ponderadoCentavos),
          formatPercentual(f.pctDoBruto),
        ])}
      />
    </>
  );
}

export function GraficoMeses({ porMes }: { porMes: DashboardResposta['porMes'] }) {
  if (porMes.length === 0) return <p className="text-sm text-slate-600">Nenhuma oportunidade em aberto.</p>;
  const nome = (m: DashboardResposta['porMes'][number]) => `${formatMes(m.mes)}${m.atrasado ? ' (atrasado)' : ''}`;
  const barras: Barra[] = porMes.map((m) => ({
    id: m.mes,
    nome: nome(m),
    valor: m.brutoCentavos,
    rotulo: formatBRL(m.brutoCentavos),
    cor: m.atrasado ? VERMELHO : AZUL,
    atrasado: m.atrasado,
    detalhes: [
      negocios(m.qtd),
      `Bruto: ${formatBRL(m.brutoCentavos)}`,
      `Balanceado: ${formatBRL(m.ponderadoCentavos)}`,
    ],
  }));
  return (
    <>
      <Barras
        barras={barras}
        prefixo="mes"
        descricao={`Valor bruto por mês de fechamento. ${porMes
          .map((m) => `${nome(m)}: ${negocios(m.qtd)}, ${formatBRL(m.brutoCentavos)}`)
          .join('; ')}`}
      />
      <VerTabela
        rotulo="Tabela por mês"
        colunas={['Mês', 'Quantidade', 'Bruto', 'Balanceado', 'Situação']}
        linhas={porMes.map((m) => [
          formatMes(m.mes),
          String(m.qtd),
          formatBRL(m.brutoCentavos),
          formatBRL(m.ponderadoCentavos),
          m.atrasado ? 'Atrasado' : 'No prazo',
        ])}
      />
    </>
  );
}
