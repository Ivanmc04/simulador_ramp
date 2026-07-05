import React from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  LabelList,
} from 'recharts';
import { SectionTitle, Stat, Semaforo, Alerta, VacioHint } from '../components/ui.jsx';
import MarcoNormativo from '../components/MarcoNormativo.jsx';
import { fmtUSD, fmtNum, fmtPct, fmtDec } from '../utils/formato.js';
import {
  nombreGrupo,
  GRUPOS_EXCLUIDOS_198_1,
  GASTO_COMPUTABLE_198_2,
} from '../constants/clasificador.js';

// Íconos en línea (sin dependencias) para las tarjetas estadísticas.
const Ico = {
  lista: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" strokeLinecap="round" />
    </svg>
  ),
  billete: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" />
    </svg>
  ),
  recibo: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 3v18l2-1 2 1 2-1 2 1 2-1 2 1V3l-2 1-2-1-2 1-2-1-2 1z" strokeLinejoin="round" />
      <path d="M9 8h6M9 12h6" strokeLinecap="round" />
    </svg>
  ),
  obra: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6" strokeLinejoin="round" />
    </svg>
  ),
  balanza: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 3v18M7 21h10M5 7l-3 6h6zM19 7l-3 6h6zM5 7h14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  check: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};
import {
  exportarPaqueteCompleto,
  exportarHTMLImprimible,
  exportarPDF,
} from '../utils/exportar.js';

// Semáforo principal (Módulo 6).
function estadoSemaforo(indicador, umbral) {
  if (indicador >= umbral)
    return { color: 'green', estado: 'CUMPLE', mensaje: `Indicador ${fmtPct(indicador)} ≥ umbral ${umbral}%` };
  if (indicador >= umbral - 5)
    return {
      color: 'yellow',
      estado: 'EN RIESGO',
      mensaje: `Indicador ${fmtPct(indicador)} — faltan ${fmtDec(umbral - indicador)} puntos`,
    };
  return { color: 'red', estado: 'NO CUMPLE', mensaje: `Indicador ${fmtPct(indicador)} bajo el umbral ${umbral}%` };
}

const colorBarra = (ind, umbral) =>
  ind >= umbral ? '#10b981' : ind >= umbral - 5 ? '#f59e0b' : '#f43f5e';

// Tooltip del gráfico por fase: muestra el porcentaje Y los montos.
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  const Fila = ({ k, v }) => (
    <div className="flex justify-between gap-6">
      <span className="text-slate-500">{k}</span>
      <span className="font-medium tabular-nums text-slate-800">{v}</span>
    </div>
  );
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold text-ramp-900">{d.etiqueta || label}</div>
      <Fila k="Indicador" v={fmtPct(d.indicador)} />
      <Fila k="Gasto computable [B]" v={fmtUSD(d.numerador)} />
      <Fila k="Egresos no financieros [A]" v={fmtUSD(d.denominador)} />
      <div className="mt-1 border-t border-slate-100 pt-1">
        <Fila k="Umbral" v={`${d.umbral}%`} />
      </div>
    </div>
  );
}

// =============================================================================
//  Concentración del presupuesto por grupo de gasto
// -----------------------------------------------------------------------------
//  Mide cómo se distribuye el presupuesto codificado entre los grupos de gasto
//  del Clasificador (2 dígitos) mediante indicadores estándar de concentración:
//   · CR-1 / CR-3: participación del grupo dominante y de los 3 principales.
//   · HHI (Herfindahl-Hirschman): suma de participaciones al cuadrado
//     (0–10.000). <1.500 baja · 1.500–2.500 moderada · >2.500 alta.
//   · Pareto: n.º de grupos que acumulan el 80% del presupuesto.
// =============================================================================
const CAT = {
  computable: { color: '#10b981', label: 'Computable RAMP (Art. 198.2)' },
  excluido: { color: '#f43f5e', label: 'Exclusión (Art. 198.1)' },
  resto: { color: '#6366f1', label: 'Demás egresos (no computables)' },
};
const categoriaGrupo = (g) =>
  GASTO_COMPUTABLE_198_2[g] ? 'computable' : GRUPOS_EXCLUIDOS_198_1.has(g) ? 'excluido' : 'resto';

function nivelHHI(hhi) {
  if (hhi >= 2500) return { nivel: 'ALTA', texto: 'alta — el presupuesto está concentrado en pocos grupos', color: '#f43f5e' };
  if (hhi >= 1500) return { nivel: 'MODERADA', texto: 'moderada', color: '#f59e0b' };
  return { nivel: 'BAJA', texto: 'baja — el presupuesto está diversificado entre varios grupos', color: '#10b981' };
}

function TooltipConc({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold text-ramp-900">
        {d.grupo} — {d.nombre}
      </div>
      <div className="flex justify-between gap-6">
        <span className="text-slate-500">Codificado</span>
        <span className="font-medium tabular-nums">{fmtUSD(d.monto)}</span>
      </div>
      <div className="flex justify-between gap-6">
        <span className="text-slate-500">Participación</span>
        <span className="font-medium tabular-nums">{fmtPct(d.pct)}</span>
      </div>
      <div className="flex justify-between gap-6">
        <span className="text-slate-500">Acumulado</span>
        <span className="font-medium tabular-nums">{fmtPct(d.acum)}</span>
      </div>
      <div className="mt-1 border-t border-slate-100 pt-1 text-slate-500">{CAT[d.cat].label}</div>
    </div>
  );
}

// Calcula participaciones, acumulado (Pareto) e índices de concentración de una
// fase presupuestaria (codificado, devengado, …). Devuelve null si no hay datos.
function analizarGrupos(porGrupo, fase) {
  const datos = Object.entries(porGrupo || {})
    .map(([g, v]) => ({ grupo: Number(g), monto: v[fase] || 0 }))
    .filter((d) => d.monto > 0)
    .sort((a, b) => b.monto - a.monto);
  const total = datos.reduce((s, d) => s + d.monto, 0);
  if (!datos.length || total <= 0) return null;
  let acum = 0;
  const filas = datos.map((d) => {
    const pct = (d.monto / total) * 100;
    acum += pct;
    return {
      ...d,
      pct,
      acum,
      nombre: nombreGrupo(d.grupo),
      cat: categoriaGrupo(d.grupo),
      etiqueta: `${d.grupo} · ${nombreGrupo(d.grupo)}`,
    };
  });
  const hhi = Math.round(filas.reduce((s, f) => s + f.pct * f.pct, 0));
  const pctCat = (cat) => filas.filter((f) => f.cat === cat).reduce((s, f) => s + f.pct, 0);
  return {
    filas,
    total,
    hhi,
    nivel: nivelHHI(hhi),
    cr1: filas[0],
    cr3: filas.slice(0, 3).reduce((s, f) => s + f.pct, 0),
    n80: filas.findIndex((f) => f.acum >= 80) + 1 || filas.length,
    pctCat,
  };
}

function ConcentracionGrupos({ resumen, fase = 'codificado' }) {
  const esDev = fase === 'devengado';
  const a = analizarGrupos(resumen.porGrupo, fase);
  if (!a) return null;
  const { filas, total, hhi, nivel, cr1, cr3, n80, pctCat } = a;
  // Para la fase devengado se contrasta la estructura con la codificada.
  const comp = esDev ? analizarGrupos(resumen.porGrupo, 'codificado') : null;
  const pctComputable = pctCat('computable');
  const pctExcluido = pctCat('excluido');
  const pctResto = pctCat('resto');
  const baseLabel = esDev ? 'gasto devengado' : 'presupuesto codificado';

  const chart = filas.slice(0, 12);

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-slate-700">
        {esDev
          ? 'Concentración de la ejecución por grupo de gasto (devengado)'
          : 'Concentración del presupuesto por grupo de gasto (codificado)'}
      </h3>
      <p className="mb-3 text-xs text-slate-400">
        Participación de cada grupo del Clasificador Presupuestario sobre el{' '}
        <strong>{baseLabel}</strong> ({fmtUSD(total)})
        {esDev && ' — la fase devengado es la base de la verificación definitiva (Art. 13 Acuerdo MEF)'}
        . Los montos y el acumulado (Pareto) se ven al pasar el cursor.
      </p>

      {/* Indicadores de concentración */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Grupo dominante (CR-1)
          </div>
          <div className="mt-1 text-xl font-bold text-ramp-900">{fmtPct(cr1.pct)}</div>
          <div className="truncate text-xs text-slate-500" title={`${cr1.grupo} — ${cr1.nombre}`}>
            {cr1.grupo} — {cr1.nombre}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            3 grupos principales (CR-3)
          </div>
          <div className="mt-1 text-xl font-bold text-ramp-900">{fmtPct(cr3)}</div>
          <div className="text-xs text-slate-500">del {baseLabel}</div>
        </div>
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Índice HHI
          </div>
          <div className="mt-1 text-xl font-bold" style={{ color: nivel.color }}>
            {fmtNum(hhi, 0)}
          </div>
          <div className="text-xs text-slate-500">concentración {nivel.nivel.toLowerCase()}</div>
        </div>
        <div className="rounded-lg border border-slate-200 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Regla 80/20 (Pareto)
          </div>
          <div className="mt-1 text-xl font-bold text-ramp-900">
            {n80} <span className="text-sm font-semibold text-slate-500">de {filas.length}</span>
          </div>
          <div className="text-xs text-slate-500">grupos acumulan el 80%</div>
        </div>
      </div>

      {/* Gráfico de barras horizontales por grupo */}
      <div style={{ width: '100%', height: chart.length * 34 + 40 }}>
        <ResponsiveContainer>
          <BarChart data={chart} layout="vertical" margin={{ top: 0, right: 48, left: 8, bottom: 0 }}>
            <XAxis type="number" unit="%" domain={[0, Math.ceil(chart[0].pct / 10) * 10]} tick={{ fontSize: 11 }} />
            <YAxis
              type="category"
              dataKey="etiqueta"
              width={225}
              interval={0}
              tick={{ fontSize: 11 }}
            />
            <Tooltip content={<TooltipConc />} cursor={{ fill: 'rgba(46,49,146,0.06)' }} />
            <Bar dataKey="pct" barSize={16} radius={[0, 4, 4, 0]}>
              <LabelList dataKey="pct" position="right" formatter={(v) => fmtPct(v)} fontSize={11} />
              {chart.map((d, i) => (
                <Cell key={i} fill={CAT[d.cat].color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {filas.length > chart.length && (
        <p className="mt-1 text-xs text-slate-400">
          Se grafican los {chart.length} grupos con mayor participación; el análisis considera los{' '}
          {filas.length}.
        </p>
      )}

      {/* Leyenda por categoría RAMP */}
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        {Object.entries(CAT).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: c.color }} />
            {c.label}: <strong>{fmtPct(pctCat(k))}</strong>
          </span>
        ))}
      </div>

      {/* Análisis dinámico */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Análisis de concentración
        </div>
        <p className="leading-relaxed">
          El {baseLabel} se distribuye en <strong>{filas.length} grupos de gasto</strong>.
          El grupo de mayor peso es <strong>{cr1.grupo} — {cr1.nombre}</strong> con{' '}
          <strong>{fmtPct(cr1.pct)}</strong> ({fmtUSD(cr1.monto)}); los tres grupos principales
          concentran <strong>{fmtPct(cr3)}</strong> y {n80 === 1 ? 'un solo grupo acumula' : `${n80} grupos acumulan`}{' '}
          el 80% del total. El índice Herfindahl-Hirschman es de <strong>{fmtNum(hhi, 0)} puntos</strong>,
          es decir, una concentración <strong>{nivel.texto}</strong>.
        </p>
        {comp && (
          <p className="mt-2 leading-relaxed">
            Frente a la estructura codificada, la ejecución{' '}
            <strong>
              {hhi > comp.hhi + 100
                ? 'está más concentrada'
                : hhi < comp.hhi - 100
                ? 'está más diversificada'
                : 'mantiene una concentración similar'}
            </strong>{' '}
            (HHI {fmtNum(hhi, 0)} vs. {fmtNum(comp.hhi, 0)} del codificado)
            {cr1.grupo === comp.cr1.grupo ? (
              <>
                , con el mismo grupo dominante ({cr1.grupo} — {cr1.nombre},{' '}
                {fmtPct(cr1.pct)} vs. {fmtPct(comp.cr1.pct)} programado)
              </>
            ) : (
              <>
                ; el grupo dominante pasa de {comp.cr1.grupo} — {comp.cr1.nombre} (
                {fmtPct(comp.cr1.pct)} programado) a {cr1.grupo} — {cr1.nombre} (
                {fmtPct(cr1.pct)} ejecutado)
              </>
            )}
            . El devengado total ({fmtUSD(total)}) equivale al{' '}
            <strong>{fmtPct((total / comp.total) * 100)}</strong> del presupuesto codificado.
          </p>
        )}
        <p className="mt-2 leading-relaxed">
          En términos de la RAMP, los grupos de naturaleza computable (73, 75, 77, 84 y 88)
          representan el <strong>{fmtPct(pctComputable)}</strong> del {baseLabel}, los grupos de
          exclusión del Art. 198.1 el <strong>{fmtPct(pctExcluido)}</strong> y los demás egresos
          (gasto corriente y otros no computables) el <strong>{fmtPct(pctResto)}</strong>.{' '}
          {pctComputable >= pctResto
            ? esDev
              ? 'La ejecución efectiva está orientada hacia el gasto computable, lo que favorece el cumplimiento de la regla en la verificación definitiva.'
              : 'La estructura presupuestaria está orientada hacia el gasto computable, lo que favorece el cumplimiento de la regla.'
            : esDev
            ? 'El peso de los egresos no computables en la ejecución condiciona el indicador definitivo: priorizar el devengo de los grupos computables mejoraría el cumplimiento.'
            : 'El peso de los egresos no computables condiciona el indicador: reorientar recursos hacia los grupos computables mejoraría el cumplimiento de la regla.'}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Nota: la participación de los grupos computables sobre el total es referencial y no
          equivale al indicador RAMP, que se calcula sobre los egresos no financieros [A] y depura
          los ítems expresamente excluidos.
        </p>
      </div>
    </div>
  );
}

export default function Dashboard({ results, config, presupuesto }) {
  if (!results.hayDatos)
    return (
      <>
        <SectionTitle titulo="Tablero" articulo="Semáforo · alertas · exportación" />
        <VacioHint>Cargue datos para ver el tablero de cumplimiento.</VacioHint>
      </>
    );

  const A = results.anexoA;
  const B = results.anexoB;
  const fc = results.faseClave; // devengado
  const sem = estadoSemaforo(fc.indicador, results.umbral);

  // Etiquetas cortas para el eje X (la larga "Asignación Inicial" se recortaba
  // y dejaba sin nombre a la primera columna).
  const ETIQ_CORTA = { inicial: 'Inicial', codificado: 'Codificado', devengado: 'Devengado', pagado: 'Pagado' };
  const chartData = results.indicadores.map((i) => ({
    fase: ETIQ_CORTA[i.fase] || i.etiqueta,
    etiqueta: i.etiqueta,
    indicador: i.indicador,
    umbral: i.umbral,
    numerador: i.numeradorValidado,
    denominador: i.denominador,
  }));

  return (
    <div className="space-y-5">
      <SectionTitle
        titulo="Tablero de Cumplimiento RAMP"
        articulo={`${config.nombreGAD || 'GAD'} · ${config.anio} · ${results.corteInfo.label}`}
      >
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-secondary"
            onClick={() =>
              exportarHTMLImprimible({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                firmas: presupuesto.firmas,
              })
            }
          >
            Imprimir
          </button>
          <button
            className="btn-secondary"
            onClick={() =>
              exportarPDF({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                firmas: presupuesto.firmas,
                firmasReceptoras: presupuesto.firmasReceptoras,
              })
            }
          >
            Descargar PDF
          </button>
          <button
            className="btn-primary"
            onClick={() =>
              exportarPaqueteCompleto({
                results,
                config,
                sigadProyectos: presupuesto.sigadProyectos,
                transferencias88: presupuesto.transferencias88,
                firmas: presupuesto.firmas,
                firmasReceptoras: presupuesto.firmasReceptoras,
              })
            }
          >
            Exportar Excel
          </button>
        </div>
      </SectionTitle>

      {/* Resumen estadístico (presupuesto codificado) */}
      {(() => {
        const R = results.resumen;
        const total = R.presupuestoTotal.codificado || 0;
        const pct = (x) => (total > 0 ? `${fmtDec((x / total) * 100)}% del total` : '—');
        return (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Stat label="Partidas" value={fmtNum(R.numPartidas, 0)} moneda={false} sub="ítems del presupuesto" accent="bg-comaga-azul" centrado />
            <Stat label="Presupuesto total" value={total} sub="codificado" accent="bg-ramp-700" icon={Ico.billete} />
            <Stat label="Gasto corriente" value={R.corriente.codificado} sub={pct(R.corriente.codificado)} accent="bg-comaga-naranja" icon={Ico.recibo} />
            <Stat label="Gasto de inversión" value={R.inversion.codificado} sub={pct(R.inversion.codificado)} accent="bg-comaga-verde" icon={Ico.obra} />
            <Stat label="Egresos no financieros [A]" value={A.computable.codificado} sub="base de cálculo" accent="bg-ramp-600" icon={Ico.balanza} />
            <Stat label="Gasto computable [B]" value={B.total.codificado} sub="inversión RAMP" accent="bg-emerald-500" icon={Ico.check} />
          </div>
        );
      })()}

      {/* Indicador principal */}
      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Indicador RAMP — fase devengado
            </div>
            <div className="mt-1 flex items-end gap-3">
              <span className="text-4xl font-bold text-ramp-900">{fmtPct(fc.indicador)}</span>
              <span className="pb-1 text-sm text-slate-500">
                bruto {fmtPct(fc.indicadorBruto)}
              </span>
            </div>
          </div>
          <div className="w-full sm:w-auto sm:min-w-[260px]">
            <Semaforo {...sem} />
          </div>
        </div>

        {/* barra de progreso hacia el umbral */}
        <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, fc.indicador)}%`,
              backgroundColor: colorBarra(fc.indicador, results.umbral),
            }}
          />
          <div
            className="absolute top-0 h-full border-r-2 border-slate-700"
            style={{ left: `${Math.min(100, results.umbral)}%` }}
            title={`Umbral ${results.umbral}%`}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
          <span>
            Umbral {config.anio}: <strong>{results.umbral}%</strong>
          </span>
          {!fc.cumple && (
            <>
              <span>
                Brecha: <strong>{fmtDec(fc.brecha)} puntos</strong>
              </span>
              <span>
                Faltante: <strong>{fmtUSD(fc.brechaUSD)}</strong>
              </span>
            </>
          )}
          {results.diasParaVencimiento != null && (
            <span>
              Plazo de reporte:{' '}
              <strong>
                {results.diasParaVencimiento >= 0
                  ? `${results.diasParaVencimiento} días`
                  : 'vencido'}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Gráfico por fase */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-700">
          Indicador por fase presupuestaria vs. umbral
        </h3>
        <p className="mb-3 text-xs text-slate-400">
          Cada barra es el <strong>% de cumplimiento</strong> de la fase (gasto computable ÷
          egresos no financieros), no un monto. Por las reformas, una fase puede tener mayor o
          menor proporción computable que otra. Los montos se ven al pasar el cursor.
        </p>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
              <XAxis dataKey="fase" interval={0} tick={{ fontSize: 12 }} />
              <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(46,49,146,0.06)' }} />
              <ReferenceLine
                y={results.umbral}
                stroke="#0f172a"
                strokeDasharray="4 4"
                label={{ value: `Umbral ${results.umbral}%`, position: 'right', fontSize: 11 }}
              />
              <Bar dataKey="indicador" radius={[4, 4, 0, 0]}>
                <LabelList dataKey="indicador" position="top" formatter={(v) => fmtPct(v)} fontSize={11} />
                {chartData.map((d, i) => (
                  <Cell key={i} fill={colorBarra(d.indicador, results.umbral)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Concentración por grupo de gasto: programación (codificado) y ejecución (devengado) */}
      <ConcentracionGrupos resumen={results.resumen} fase="codificado" />
      <ConcentracionGrupos resumen={results.resumen} fase="devengado" />

      {/* Marco normativo, consecuencias y plazos */}
      <MarcoNormativo results={results} config={config} />

      {/* Alertas */}
      <div className="card p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">
          Alertas automáticas ({results.alertas.length})
        </h3>
        {results.alertas.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            Sin alertas: no se detectan inconsistencias en los datos cargados.
          </div>
        ) : (
          <div className="space-y-2">
            {results.alertas.map((a) => (
              <Alerta key={a.id} alerta={a} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
