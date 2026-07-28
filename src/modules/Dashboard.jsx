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
        <span className="text-slate-500">Monto</span>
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

// Recorta un texto largo para las etiquetas del eje del gráfico.
const corto = (s, n = 20) => (String(s).length > n ? String(s).slice(0, n - 1).trimEnd() + '…' : s);

// Mini-indicador compacto (dentro de cada columna de gráfico). El valor se
// envuelve (no se trunca) para que el dato completo quede siempre visible.
function MiniStat({ k, v, color }) {
  return (
    <div className="rounded-md border border-slate-100 bg-slate-50 px-2 py-1">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{k}</div>
      <div
        className="break-words text-xs font-semibold leading-snug text-slate-700"
        style={color ? { color } : undefined}
        title={v}
      >
        {v}
      </div>
    </div>
  );
}

// Columna con el gráfico de una fase (programación o ejecución).
function ColumnaConc({ titulo, sub, a }) {
  const chart = a.filas
    .slice(0, 10)
    .map((f) => ({ ...f, etiqueta: `${f.grupo} · ${corto(f.nombre)}` }));
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="text-xs font-bold uppercase tracking-wide text-ramp-900">{titulo}</div>
      <div className="mb-2 text-[11px] text-slate-400">{sub}</div>
      <div className="mb-3 grid grid-cols-2 gap-1.5">
        <MiniStat k="Dominante (CR-1)" v={`${fmtPct(a.cr1.pct)} · ${a.cr1.grupo} ${corto(a.cr1.nombre, 16)}`} />
        <MiniStat k="CR-3" v={fmtPct(a.cr3)} />
        <MiniStat k="HHI" v={`${fmtNum(a.hhi, 0)} · ${a.nivel.nivel.toLowerCase()}`} color={a.nivel.color} />
        <MiniStat k="Pareto 80%" v={`${a.n80} de ${a.filas.length} grupos`} />
      </div>
      <div style={{ width: '100%', height: chart.length * 28 + 36 }}>
        <ResponsiveContainer>
          <BarChart data={chart} layout="vertical" margin={{ top: 0, right: 42, left: 0, bottom: 0 }}>
            <XAxis
              type="number"
              unit="%"
              domain={[0, Math.ceil(chart[0].pct / 10) * 10]}
              tick={{ fontSize: 10 }}
            />
            <YAxis type="category" dataKey="etiqueta" width={148} interval={0} tick={{ fontSize: 10 }} />
            <Tooltip content={<TooltipConc />} cursor={{ fill: 'rgba(46,49,146,0.06)' }} />
            <Bar dataKey="pct" barSize={13} radius={[0, 4, 4, 0]}>
              <LabelList dataKey="pct" position="right" formatter={(v) => fmtPct(v)} fontSize={10} />
              {chart.map((d, i) => (
                <Cell key={i} fill={CAT[d.cat].color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {a.filas.length > chart.length && (
        <p className="mt-1 text-[11px] text-slate-400">
          Se grafican los {chart.length} grupos principales; el análisis considera los {a.filas.length}.
        </p>
      )}
    </div>
  );
}

function ConcentracionGrupos({ resumen }) {
  const cod = analizarGrupos(resumen.porGrupo, 'codificado');
  const dev = analizarGrupos(resumen.porGrupo, 'devengado');
  if (!cod && !dev) return null;
  const ref = dev || cod; // fase de referencia para la conclusión RAMP

  // Párrafo de análisis de una fase (se reutiliza para codificado y devengado).
  const parrafoFase = (a, etiqueta, base) => (
    <p className="leading-relaxed">
      <strong>{etiqueta}:</strong> el {base} se distribuye en{' '}
      <strong>{a.filas.length} grupos de gasto</strong>. El de mayor peso es{' '}
      <strong>
        {a.cr1.grupo} — {a.cr1.nombre}
      </strong>{' '}
      con <strong>{fmtPct(a.cr1.pct)}</strong> ({fmtUSD(a.cr1.monto)}); los tres principales
      concentran <strong>{fmtPct(a.cr3)}</strong> y{' '}
      {a.n80 === 1 ? 'un solo grupo acumula' : `${a.n80} grupos acumulan`} el 80% del total. El
      índice Herfindahl-Hirschman es de <strong>{fmtNum(a.hhi, 0)} puntos</strong>: concentración{' '}
      <strong>{a.nivel.texto}</strong>.
    </p>
  );

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-slate-700">
        Concentración del presupuesto por grupo de gasto
      </h3>
      <p className="mb-3 text-xs text-slate-400">
        Participación de cada grupo del Clasificador Presupuestario en la{' '}
        <strong>programación (codificado)</strong> y en la <strong>ejecución (devengado)</strong>.
        Los montos y el acumulado (Pareto) se ven al pasar el cursor sobre las barras.
      </p>

      {/* Gráficos lado a lado */}
      <div className="grid gap-4 lg:grid-cols-2">
        {cod && (
          <ColumnaConc titulo="Programación — codificado" sub={`Total ${fmtUSD(cod.total)}`} a={cod} />
        )}
        {dev && (
          <ColumnaConc
            titulo="Ejecución — devengado"
            sub={`Total ${fmtUSD(dev.total)} · base de la verificación definitiva (Art. 13 Acuerdo MEF)`}
            a={dev}
          />
        )}
      </div>

      {/* Leyenda compartida */}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        {Object.entries(CAT).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: c.color }} />
            {c.label}
          </span>
        ))}
      </div>

      {/* Análisis (abajo, común a los dos gráficos) */}
      <div className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Análisis de concentración
        </div>
        {cod && parrafoFase(cod, 'Programación (codificado)', 'presupuesto codificado')}
        {dev && parrafoFase(dev, 'Ejecución (devengado)', 'gasto devengado')}
        {cod && dev && (
          <p className="leading-relaxed">
            <strong>Comparación:</strong> frente a la estructura codificada, la ejecución{' '}
            <strong>
              {dev.hhi > cod.hhi + 100
                ? 'está más concentrada'
                : dev.hhi < cod.hhi - 100
                ? 'está más diversificada'
                : 'mantiene una concentración similar'}
            </strong>{' '}
            (HHI {fmtNum(dev.hhi, 0)} vs. {fmtNum(cod.hhi, 0)})
            {dev.cr1.grupo === cod.cr1.grupo ? (
              <>
                , con el mismo grupo dominante ({dev.cr1.grupo} — {dev.cr1.nombre}:{' '}
                {fmtPct(dev.cr1.pct)} ejecutado vs. {fmtPct(cod.cr1.pct)} programado)
              </>
            ) : (
              <>
                ; el grupo dominante pasa de {cod.cr1.grupo} — {cod.cr1.nombre} (
                {fmtPct(cod.cr1.pct)} programado) a {dev.cr1.grupo} — {dev.cr1.nombre} (
                {fmtPct(dev.cr1.pct)} ejecutado)
              </>
            )}
            . El devengado total ({fmtUSD(dev.total)}) equivale al{' '}
            <strong>{fmtPct((dev.total / cod.total) * 100)}</strong> del presupuesto codificado.
          </p>
        )}
        <p className="leading-relaxed">
          <strong>Lectura RAMP:</strong> los grupos de naturaleza computable (73, 75, 77, 84 y 88)
          representan
          {cod && (
            <>
              {' '}
              el <strong>{fmtPct(cod.pctCat('computable'))}</strong> del codificado
            </>
          )}
          {cod && dev && ' y'}
          {dev && (
            <>
              {' '}
              el <strong>{fmtPct(dev.pctCat('computable'))}</strong> del devengado
            </>
          )}
          ; los grupos de exclusión del Art. 198.1
          {cod && <> el {fmtPct(cod.pctCat('excluido'))} del codificado</>}
          {cod && dev && ' y'}
          {dev && <> el {fmtPct(dev.pctCat('excluido'))} del devengado</>}
          ; el resto corresponde a gasto corriente y otros egresos no computables.{' '}
          {ref.pctCat('computable') >= ref.pctCat('resto')
            ? 'La estructura del gasto está orientada hacia los grupos computables, lo que favorece el cumplimiento de la regla.'
            : 'El peso de los egresos no computables condiciona el indicador: priorizar los grupos computables mejoraría el cumplimiento de la regla.'}
        </p>
        <p className="text-xs text-slate-500">
          Nota: la participación de los grupos computables es referencial y no equivale al
          indicador RAMP, que se calcula sobre los egresos no financieros [A] y depura los ítems
          expresamente excluidos.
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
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

      {/* Concentración por grupo de gasto: gráficos juntos (codificado | devengado) y análisis abajo */}
      <ConcentracionGrupos resumen={results.resumen} />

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
